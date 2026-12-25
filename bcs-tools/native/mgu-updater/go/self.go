package main

// Which updater this binary is. One source gives two tools: mgu-updater,
// the head unit's updater, and bcs-updater, which works for BCS Store
// beside another Store's mgu-updater (native/bcs-updater/README.md). The id
// is set when it is linked (Makefile, SELF); every place of the tool's own
// (/var/opt/<id>, /run/<id>, its uplink drop-in, its firewall mark) comes
// from it, so the two never share one.

import (
	"path/filepath"
	"strings"
)

var self = "mgu-updater"

// ownPath: a path in the tool's own folder.
func ownPath(p string) string { return filepath.Join("/var/opt", self, p) }

// ownRun: a path in the tool's own folder in /run.
func ownRun(p string) string { return filepath.Join("/run", self, p) }

func userAgent(version string) string { return self + "/" + version }

// beside: another updater looks after this head unit (conf beside, its id).
// This one then installs, updates and removes what it is asked to, and leaves
// the car's own care to that one: no app put back that MainApp lost, no
// broken tool laid again, no App Manager taken over, no old app home
// released. Two doing it would do it twice, or undo each other.
func beside(conf map[string]string) bool { return conf["beside"] != "" }

// keptOut: whether id is never listed, offered or installed by this updater
// (conf kept_out: what the updater beside it keeps for itself).
func keptOut(conf map[string]string, id string) bool {
	return contains(strings.Fields(conf["kept_out"]), id)
}

// secretFile, webURLFile: the files in a Store's data folder this updater
// writes. Two updaters serve one Store, so each has names of its own.
func secretFile(conf map[string]string) string { return confOr(conf, "secret_file", "updater-secret") }
func webURLFile(conf map[string]string) string { return confOr(conf, "web_url_file", "web-url") }
