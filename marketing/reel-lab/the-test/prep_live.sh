#!/usr/bin/env bash
# The nine live squares, 30 a second from the moment they land (cues.js, START + 2.87): prep_live.sh <assets dir> <out dir>
# taxi JJRicks Studios (CC BY 3.0). heli NASA/JPL-Caltech. bee NASA. striker Unitree RoboCup set (Apache 2.0). the rest Coverr.
set -e; A=$1; O=$2; N=435; g="eq=contrast=1.08:saturation=1.12"
cut() { mkdir -p $O/live/$1; ffmpeg -v error -y -stream_loop ${6:-0} -ss $3 -i $A/src/$2.mp4 -vf "setpts=${8:-1}*(PTS-STARTPTS),fps=30,crop=$4,scale=${7:-600}:${7:-600}:flags=lanczos,$5" -frames:v $N -q:v 3 $O/live/$1/%04d.jpg; echo $1 $(ls $O/live/$1 | wc -l); }
cut 0 taxi 0.4 880:880:240:60 "eq=contrast=1.10:brightness=.03:saturation=1.1" & cut 1 heli1 15.1 300:300:480:368 "unsharp=5:5:.9,eq=contrast=1.35:saturation=1.05:brightness=-.05" & cut 2 bee 271.6 'ih:ih:(iw-ih)*.72:0' "$g" & cut 3 fact 0 1080:1080:420:0 "$g" 2 & wait
cut 4 vac2 15.2 "ih:ih:240+430*clip((t-3.2)/2.6\\,0\\,1):0" "$g" 0 600 1.43 & cut 5 code 3.6 860:860:380:0 "$g" 0 600 1.9 & cut 6 wood 0 1080:1080:500:0 "$g" 2 & cut 8 person 0 1080:1080:480:0 "eq=contrast=1.08:brightness=.05:saturation=1.05" 1 1080 & wait
