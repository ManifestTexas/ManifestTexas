#!/bin/bash
# compares every file the live site sends with the site's folder
S=https://manifesttexaslive.com; R=$(git rev-parse --show-toplevel); n=0; bad=0
chk(){ n=$((n+1)); for t in 1 2 3; do curl -s "$S$1" -o /tmp/lc.bin; cmp -s /tmp/lc.bin "$2" && return; sleep 1; done; bad=$((bad+1)); echo "differs: $1"; }
cd $R/livesite; for f in $(ls *.js *.css *.json 2>/dev/null | grep -v '^sw.js'); do chk /assets/$f $f; done
chk /sw.js sw.js
cd $R/vrlive; for f in $(ls | grep '^vr' | grep -E '\.(js|json)$'); do chk /assets/$f $f; done
cd $R/assets/media/how; for f in *; do chk /media/how/$f $f; done
for p in demo:demo compete:compete channels:channels friends:friends admin:admin vr:vr app:app studio:studio watch/manifest-texas-presents-01-17:watch judge/manifest-texas-presents-01-17:judge screen/manifest-texas-presents-01-17:screen upload/manifest-texas-presents-01-17:upload; do chk /${p%%:*} $R/livesite/pages/${p##*:}.html; done
echo "$n checked, $bad differ"
