package main

import (
	"os"
	"path/filepath"
	"testing"
)

// BCS: a head unit set up with the MGU Store's built-in source is moved to BCS's catalog, once, keeping every other source.
func TestMoveBuiltin(t *testing.T) {
	dir := t.TempDir()
	src := filepath.Join(dir, "sources.json")
	other := O{"id": "bcs-asia_app-store", "type": "github", "repo": "bcs-asia/app-store", "channel": "releases"}
	if err := saveSources(src, []O{{"id": "mgu-store", "type": "github", "repo": "robertnisipeanu/mgu-store", "builtin": true}, other}); err != nil {
		t.Fatal(err)
	}
	state := filepath.Join(dir, "state")
	os.MkdirAll(filepath.Join(state, "sources"), 0o755)
	kept := filepath.Join(state, "sources", "mgu-store.json")
	write := func() {
		os.WriteFile(kept, []byte(`{"components":[{"id":"mgu-updater","kind":"tool","version":"0.8.89"}]}`), 0o644)
	}
	write()
	conf := func(at string) map[string]string {
		return map[string]string{"sources": src, "state_dir": state, "builtin_url": at, "store_app": "bcs_store"}
	}
	check := func(u *updater, at string) {
		t.Helper()
		if len(u.stored) != 2 || u.stored[0]["id"] != "mgu-store" || u.stored[0]["url"] != at || !truthy(u.stored[0]["builtin"]) || u.stored[1]["repo"] != "bcs-asia/app-store" {
			t.Fatalf("stored: %v", u.stored)
		}
	}
	a, b := "https://example.org/test/catalog.json", "https://example.org/public/catalog.json"
	u := testUpdater(t, conf(a))
	u.loadSources()
	check(u, a)
	if exists(kept) || len(u.src["mgu-store"].components) != 0 {
		t.Error("the old place's listing is still used")
	}
	saved, err := loadSources(src)
	if err != nil || len(saved) != 2 || saved[0]["url"] != a {
		t.Fatalf("saved: %v %v", saved, err)
	}
	// the next start: nothing moves, the listing stays
	write()
	u = testUpdater(t, conf(a))
	u.loadSources()
	check(u, a)
	if !exists(kept) {
		t.Error("a start that moves nothing dropped the listing")
	}
	// a stick for a car that still has the MGU Store's built-in source counts as the built-in one here too
	u.conf["builtin_repo"] = "robertnisipeanu/mgu-store"
	stick := func(of string) string {
		u.src["usb:x"] = &runtime{def: O{"id": "usb:x", "type": "usb"}, copyOf: of}
		return u.originOf("usb:x")
	}
	if got := stick("github:robertnisipeanu/mgu-store"); got != "mgu-store" {
		t.Errorf("the tools' stick: origin %q", got)
	}
	if got := stick("github:bcs-asia/app-store"); got != "bcs-asia_app-store" {
		t.Errorf("the Store's stick: origin %q", got)
	}
	// from one place to another
	u = testUpdater(t, conf(b))
	u.loadSources()
	check(u, b)
	// no sources yet
	c := conf(a)
	c["sources"] = filepath.Join(dir, "none.json")
	u = testUpdater(t, c)
	u.loadSources()
	if len(u.stored) != 1 || u.stored[0]["url"] != a {
		t.Errorf("a new head unit: %v", u.stored)
	}
}

// BCS: the shipped settings name BCS Store and BCS's catalog, also over an old setting on the head unit.
func TestShippedConf(t *testing.T) {
	local := filepath.Join(t.TempDir(), "local.conf")
	os.WriteFile(local, []byte("store_app = robertn_store\n"), 0o644)
	t.Setenv("MGU_UPDATER_CONF", local)
	t.Setenv("MGU_UPDATER_BASE_CONF", "../updater.conf")
	c := loadConf()
	if c["store_app"] != "bcs_store" || !httpsURLRe.MatchString(c["builtin_url"]) || c["stats_url"] != "" || c["default_sources"] != "" {
		t.Errorf("%q %q %q %q", c["store_app"], c["builtin_url"], c["stats_url"], c["default_sources"])
	}
}
