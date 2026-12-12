package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	apihttp "github.com/sras1599/wordit/backend/api/http"
	apiws "github.com/sras1599/wordit/backend/api/ws"
	"github.com/sras1599/wordit/backend/config"
	"github.com/sras1599/wordit/backend/internal/dictionary"
	"github.com/sras1599/wordit/backend/internal/room"
	"github.com/sras1599/wordit/backend/internal/storage"
	internalws "github.com/sras1599/wordit/backend/internal/ws"
)

func main() {
	cfg := config.Load()
	slog.SetDefault(slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelDebug,
	})))
	startupCtx, startupCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer startupCancel()

	store, cleanup, err := storage.NewFromConfig(startupCtx, cfg)
	if err != nil {
		slog.Error("failed to initialize storage", "error", err)
		os.Exit(1)
	}
	defer cleanup()

	dict, err := dictionary.NewEmbeddedEnglishChecker()
	if err != nil {
		slog.Error("failed to initialize dictionary", "error", err)
		os.Exit(1)
	}

	hub := internalws.NewHub(store, dict)
	hub.RecoverMatches()
	server := &http.Server{
		Addr:    cfg.Addr(),
		Handler: newHandler(store, hub, cfg.CORSOrigin),
	}

	errCh := make(chan error, 1)
	go listenAndServe("HTTP", server, errCh)

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

	select {
	case err := <-errCh:
		slog.Error("server failed", "error", err)
		os.Exit(1)
	case sig := <-sigCh:
		slog.Info("received signal, shutting down", "signal", sig.String())
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	shutdownServer("HTTP", server, ctx)
}

func newHandler(store room.Store, hub *internalws.Hub, corsOrigin string) http.Handler {
	restMux := http.NewServeMux()
	apihttp.RegisterRoutes(restMux, store)
	restMux.HandleFunc("POST /rooms/{roomCode}/forfeit", hub.ServeForfeit)

	mux := http.NewServeMux()
	// Keep WebSocket upgrades outside the REST response-writer wrapper.
	apiws.RegisterRoutes(mux, hub)
	mux.Handle("/", apihttp.LoggingMiddleware(apihttp.CORSMiddleware(corsOrigin, restMux)))
	return mux
}

func listenAndServe(name string, srv *http.Server, errCh chan<- error) {
	slog.Info("starting server", "name", name, "addr", srv.Addr)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		errCh <- err
	}
}

func shutdownServer(name string, srv *http.Server, ctx context.Context) {
	if err := srv.Shutdown(ctx); err != nil {
		slog.Error("server shutdown error", "name", name, "error", err)
		return
	}

	slog.Info("server stopped", "name", name)
}
