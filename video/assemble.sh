#!/bin/sh
# Assemble ECHO BAT video from rendered frames (24 fps, 1080x1920).
# Usage: sh video/assemble.sh
# Output: video/echo-bat-1080x1920.mp4 (36 s, silent — X accepts silent video).
set -e
cd "$(dirname "$0")"
ffmpeg -y -v error -framerate 24 -i frames/frame_%04d.png \
  -c:v libx264 -pix_fmt yuv420p -crf 20 -preset medium -movflags +faststart \
  echo-bat-1080x1920.mp4
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate \
  -of default=noprint_wrappers=1 echo-bat-1080x1920.mp4
