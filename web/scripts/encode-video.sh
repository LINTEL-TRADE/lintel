#!/usr/bin/env bash
# Olah klip Pexels menjadi loop mulus untuk web. Ringan: 2 thread, satu per satu.
set -e
FF=/c/ffmpeg/bin/ffmpeg
S=../docs/design/video/source
O=public/video
T=.video-tmp
mkdir -p "$O" "$T"
loop() { # $1 sumber, $2 nama, $3 fps, $4 filter warna
  "$FF" -v error -y -i "$1" -filter_complex "[0:v]fps=$3,scale=1920:1080:flags=lanczos,$4,format=yuv420p,split[a][b];[a]trim=1.2:11.9,setpts=PTS-STARTPTS[m];[b]trim=0:1.2,setpts=PTS-STARTPTS[h];[m][h]xfade=transition=fade:duration=1.2:offset=9.5[v]" -map "[v]" -an -c:v libx264 -preset veryfast -crf 14 -threads 2 "$T/$2-master.mp4"
  "$FF" -v error -y -i "$T/$2-master.mp4" -an -c:v libx264 -preset medium -crf 26 -pix_fmt yuv420p -movflags +faststart -threads 2 "$O/$2-1080.mp4"
  "$FF" -v error -y -i "$T/$2-master.mp4" -an -vf scale=1280:720:flags=lanczos -c:v libx264 -preset medium -crf 27 -pix_fmt yuv420p -movflags +faststart -threads 2 "$O/$2-720.mp4"
  "$FF" -v error -y -i "$T/$2-master.mp4" -an -c:v libvpx-vp9 -crf 37 -b:v 0 -cpu-used 5 -row-mt 1 -threads 2 "$O/$2-1080.webm"
  "$FF" -v error -y -i "$T/$2-master.mp4" -frames:v 1 -q:v 4 "$O/$2-poster.jpg"
  echo "selesai $2"
}
loop "$S/hero-lava-and-eruption-4-20217377-1440p.mp4" hero 25 "eq=contrast=1.06:saturation=1.04"
loop "$S/penutup-lava-river-iceland-17675069-1080p.mp4" closing 25 "hue=h=6,eq=contrast=1.05"
rm -rf "$T"
ls -la "$O"
