#!/bin/bash
# usage: crawl.sh outdir
OUT=$1; mkdir -p $OUT/pages
cd $OUT
curl -sL https://sslaw.com.ua/sitemap.xml -o sitemap.xml
grep -o '<loc>[^<]*</loc>' sitemap.xml | sed 's/<\/\?loc>//g' > urls.txt
grep -o 'href="//sslaw.com.ua/[^"]*"' index.html | sed 's/href="/https:/;s/"$//' | grep -v -E 'wp-content|wp-json|feed|xmlrpc|wp-includes' >> urls.txt
sort -u urls.txt -o urls.txt
wc -l urls.txt
i=0
while read u; do i=$((i+1)); f=$(printf "pages/%03d.html" $i); echo "$u" > $f.url; curl -sL "$u" -o $f; done < urls.txt
