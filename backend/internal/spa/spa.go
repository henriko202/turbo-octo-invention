// Package spa serves the built frontend: static files from a directory, and
// index.html for any other path so client-side routing works on reload.
package spa

import (
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path"
	"strings"

	"github.com/henriko202/turbo-octo-invention/backend/internal/platform/respond"
)

const (
	indexFile = "index.html"

	// Vite fingerprints everything under assets/, so a file there never
	// changes under the same name.
	assetsPrefix   = "assets/"
	immutableCache = "public, max-age=31536000, immutable"
	revalidate     = "no-cache"
)

// App serves one built single-page app.
type App struct {
	root  *os.Root
	files fs.FS
}

// Open serves the app in dir. Files are read through an os.Root, so no
// request path or symlink can reach outside dir. It fails if dir has no
// index.html.
func Open(dir string) (*App, error) {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, fmt.Errorf("spa: open static directory: %w", err)
	}
	info, err := root.Stat(indexFile)
	if err == nil && !info.Mode().IsRegular() {
		err = errors.New("not a regular file")
	}
	if err != nil {
		_ = root.Close()
		return nil, fmt.Errorf("spa: %s in %s: %w", indexFile, dir, err)
	}
	return &App{root: root, files: root.FS()}, nil
}

// Close releases the static directory.
func (a *App) Close() error { return a.root.Close() }

// Register mounts the app on mux as the catch-all GET route. More specific
// routes registered on the same mux, such as /healthz, take precedence.
func (a *App) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /", a.serve)
}

func (a *App) serve(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")

	if info, err := fs.Stat(a.files, name); err == nil && info.Mode().IsRegular() {
		if strings.HasPrefix(name, assetsPrefix) {
			w.Header().Set("Cache-Control", immutableCache)
		} else {
			w.Header().Set("Cache-Control", revalidate)
		}
		// name is path.Clean'ed and resolved inside an os.Root, which rejects
		// any path or symlink that escapes the static directory.
		http.ServeFileFS(w, r, a.files, name) //nolint:gosec // see above
		return
	}

	// A missing path with an extension is a missing file, not a client-side
	// route: answering a missing script with index.html would hide the error.
	if path.Ext(name) != "" {
		respond.Problem(w, respond.NewProblem(http.StatusNotFound, respond.CodeNotFound, "No file exists at this path."))
		return
	}
	w.Header().Set("Cache-Control", revalidate)
	http.ServeFileFS(w, r, a.files, indexFile)
}
