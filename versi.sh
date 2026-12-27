#!/bin/sh
# Menaikkan nomor versi di sw.js dan index.html sekaligus. Wajib setiap kali ada berkas yang berubah.
sed -i "s/'simkasa-[0-9][0-9]*'/'simkasa-$1'/" sw.js && sed -i "s/?v=[0-9]*/?v=$1/g" index.html && grep -c "?v=$1" index.html
