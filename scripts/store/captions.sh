#!/usr/bin/env bash
# Localized benefit captions shared by compose.sh (phone) and compose-tablet.sh.
# Slots 01-07 are the same screens on phone and tablet; 08 (dark theme) exists on phone only.
caption_for() { # <locale> <slot>
  case "$1:$2" in
    en:01) echo "Discover a new country every day" ;;
    en:02) echo "Browse 250 countries and territories" ;;
    en:03) echo "Capital, currency, languages and more" ;;
    en:04) echo "See every country on the map" ;;
    en:05) echo "Test your geography knowledge" ;;
    en:06) echo "Save the countries you love" ;;
    en:07) echo "Compare countries side by side" ;;
    en:08) echo "Light and dark themes" ;;
    pl:01) echo "Odkrywaj nowy kraj każdego dnia" ;;
    pl:02) echo "Przeglądaj 250 krajów i terytoriów" ;;
    pl:03) echo "Stolica, waluta, języki i wiele więcej" ;;
    pl:04) echo "Zobacz każdy kraj na mapie" ;;
    pl:05) echo "Sprawdź swoją wiedzę o świecie" ;;
    pl:06) echo "Zapisuj ulubione kraje" ;;
    pl:07) echo "Porównuj kraje obok siebie" ;;
    es:01) echo "Descubre un país nuevo cada día" ;;
    es:02) echo "Explora 250 países y territorios" ;;
    es:03) echo "Capital, moneda, idiomas y mucho más" ;;
    es:04) echo "Mira cada país en el mapa" ;;
    es:05) echo "Pon a prueba tu geografía" ;;
    es:06) echo "Guarda los países que te gustan" ;;
    es:07) echo "Compara países lado a lado" ;;
    fr:01) echo "Découvrez un nouveau pays chaque jour" ;;
    fr:02) echo "Explorez 250 pays et territoires" ;;
    fr:03) echo "Capitale, monnaie, langues et plus encore" ;;
    fr:04) echo "Voyez chaque pays sur la carte" ;;
    fr:05) echo "Testez vos connaissances en géographie" ;;
    fr:06) echo "Gardez vos pays préférés" ;;
    fr:07) echo "Comparez les pays côte à côte" ;;
    de:01) echo "Entdecke jeden Tag ein neues Land" ;;
    de:02) echo "Erkunde 250 Länder und Gebiete" ;;
    de:03) echo "Hauptstadt, Währung, Sprachen und mehr" ;;
    de:04) echo "Sieh jedes Land auf der Karte" ;;
    de:05) echo "Teste dein Geografiewissen" ;;
    de:06) echo "Speichere deine Lieblingsländer" ;;
    de:07) echo "Vergleiche Länder direkt nebeneinander" ;;
    *) return 1 ;;
  esac
}
