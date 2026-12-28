# BeatBop

Record vocals, build beats and mix songs in your browser. Created by Vezzo910.

[Open BeatBop](https://xanxadu.github.io/BeatBop-1.4.0/)

## Start a song

1. On the Beat track, choose **Import** or **Make beat**.
2. Connect headphones and choose **Record** on the Vocals track. Press **Stop recording** to keep the take.
3. To add another part, choose **Add track**. Click the track name to rename it. The three dots open track options.
4. Choose **Export** for a stereo WAV, MP3 or individual WAV stems.

## Projects and backups

BeatBop saves projects in the current browser. To move a project to another device or keep a backup, open **BeatBop → Projects & backups → Export project JSON**. The file includes your recordings and edits. Importing a backup creates a new project.

**Save recovery point** keeps one snapshot per project in the same browser. Opening it creates a separate copy. Clearing site data removes local projects and recovery points.

## Development log

### 1.5.0 · Tracks and recording

- Added track types, track reordering, a compact view and Fit song.
- Added vocal comping, punch recording, volume automation, filter chains and track freezing.
- Added recovery points and 24-bit WAV export.
- Improved stereo waveform display and shortened the playback scheduling delay.

### 1.4.0 · Mobile and distribution

- Added an Android app preview with system file pickers.
- Added mobile installation guidance and WAV sharing.
- Improved mobile layouts and recording cleanup when the app is backgrounded.
- Added Windows and Android distribution builds.

## Running the web app

Serve this directory from localhost or HTTPS. Keep the js and vendor directories alongside index.html. No build step is required. After the first successful offline installation, close all open studio tabs and reopen the site to activate a pending update.

See [third-party credits](vendor/NOTICE.txt) for Inter and the MP3 encoder.

