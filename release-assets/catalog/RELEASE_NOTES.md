# BCS Store 3.4.39


- Installing BCS NAV (or its tools) now removes every other map-on-cluster app and its tools first, in the same
  press: Maps on cluster (robertn_waze_cluster with waze-on-cluster and cluster-render), CarPlay map on cluster
  (carplay_map_toggle, carplay-map) and CarPlay Map Mirror (vlad_carplay_mirror, vlad-carplay-mirror). They patch the
  same CarPlay and take the same cluster slots, so only one can run. A tool another app still needs stays installed;
  BCS NAV Map's install step then turns it off.
