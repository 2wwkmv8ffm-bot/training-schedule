# 사용: prev.sh 출력 위상들 키...  (4개씩 나눠 동시에)
out=$1; ph=$2; shift 2; keys=("$@"); n=${#keys[@]}; np=$(echo $ph | tr ',' '\n' | wc -l)
for j in 0 1 2 3; do l=""; for ((i=j;i<n;i+=4)); do l="$l,${keys[$i]}"; done; [ -n "$l" ] && (v/bin/python run.py ${l#,} $ph ${SZ:-320x240x6} 2>&1 | grep -v "render  \|CUEW\|^$" | tail -n 60) & done; wait
fs=""; for k in "${keys[@]}"; do for ((i=0;i<np;i++)); do fs="$fs o/p_${k}_$i.png"; done; done
v/bin/python sheet.py o/$out.png $((np*2)) $fs
