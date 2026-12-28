#!/bin/sh
# prep_clips.sh <clips> <foot>. Real people doing the boring bit, from Coverr. Crop, colour and speed only. No faces: it is meant to be you.
set -e; C=$1; F=$2; G="eq=contrast=1.06:saturation=.86:brightness=.02,format=yuv444p"
cut() { mkdir -p "$F/$1"; rm -f "$F/$1"/*; ffmpeg -v error -y -ss "$3" -i "$C/$2.mp4" -vf "$5,fps=30,scale=1080:${6:-1920}:flags=lanczos,$G,unsharp=5:5:.5" -frames:v "$4" -q:v 2 "$F/$1/%04d.jpg"; }
# `you` starts on the Christmas garland and pans to the calculator.
# coverr: a-girl-using-a-calculator-553, a-guy-puts-the-paper-in-the-printer-machine-4871, a-man-talks-on-the-phone-3442, typing-on-a-laptop-keyboard-8013
cut you  you  3.6 240 "crop=608:1080:'110+570*(1-cos(PI*min(max(t-.7\,0)/3.1\,1)))/2':0,eq=gamma=1.6" & cut inv inv 1.6 60 "crop=600:832:1000:248,eq=gamma=1.4" 1500 & cut call call 5.6 60 "crop=608:1080:850:0,eq=gamma=1.2" & cut type type 1.0 100 "crop=608:1080:640:0" & wait
