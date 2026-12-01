# Encore

Your web companion for synced Spotify lyrics and controls.

Sing along with lyrics that follow the song 🎤, control Spotify from any tab 🎧, and write synced lyrics for the songs that don't have them yet ✍️. It works with Spotify Free and Premium, in Chrome, Edge, Firefox, Opera and Safari.

## ✨ Features

### 🎤 Lyrics in time with the music

- Lyrics appear the moment a song starts.
- The current line lights up, and the lyrics scroll with the song.
- Click any line to jump to that part of the song ⏩.
- Plain lyrics and instrumentals look just as clean.

### ✍️ Write your own lyrics

- Scroll through the song and click a moment to write a line there.
- Drag a line to fix its timing, then scrub the song to check it.
- Drafts save as you type 💾, so closing the popup never loses your work.
- Export an LRC file, or publish to LRCLIB so everyone can sing along 🎶.

### ▶️ Playback

- Play, pause, skip and seek, and start any album, playlist or artist.
- Change the volume 🔊, shuffle 🔀 and repeat 🔁.\*
- Move playback between your computer, phone and speakers 📱💻.\*
- See what's up next ⏭️, add songs to the queue and reorder it.\*
- Keyboard shortcuts ⌨️ for playback, and for any song, album or playlist.

\* Needs Spotify Premium. See Spotify Free and Premium below.

### 🏠 Your music

- A home page with your recent plays, top tracks and artists, new releases and playlists. Rearrange the sections and choose how each one looks.
- Search tracks, albums, artists, playlists and podcasts 🎙️, and filter by artist, genre, year or type 🔍.
- A page for every album, artist, playlist and podcast.

### 📋 Playlist tools

- Add a song to several playlists at once, or start a new playlist with it.
- Rename a playlist, edit its description, upload a cover 🖼️, and make it private 🔒 or collaborative 🤝.
- Copy a playlist or album into a new playlist.
- Find and remove duplicate songs 🧹.

### 🪟 Popup or side panel

Open the player from the toolbar and resize the popup to fit 📐. It keeps that size for next time. Or keep the player open in the side panel while you browse.

## 💎 Spotify Free and Premium

Spotify lets only Premium accounts control playback through its API. On Spotify Free, you still get the lyrics, your library and the playlist tools, and the extension opens Spotify when you choose something to play.

To play, pause, skip and seek on Spotify Free too, turn on **Web Player control** in Settings ⚙️. The extension then keeps a Spotify Web Player tab open in the background and controls playback through it. You need to be signed in to open.spotify.com in the same browser.

|                                          | Spotify Premium | Spotify Free | Spotify Free + Web Player control |
| ---------------------------------------- | :-------------: | :----------: | :-------------------------------: |
| Synced lyrics and the lyric editor       |       ✅        |      ✅      |                ✅                 |
| Home, search, library and playlist tools |       ✅        |      ✅      |                ✅                 |
| See what's playing and what's up next    |       ✅        |      ✅      |                ✅                 |
| Play, pause, skip and seek               |       ✅        |      ❌      |                ✅                 |
| Start an album, playlist or artist       |       ✅        |      ❌      |                ✅                 |
| Volume, shuffle and repeat               |       ✅        |      ❌      |                ❌                 |
| Switch devices                           |       ✅        |      ❌      |                ❌                 |
| Add to and reorder the queue             |       ✅        |      ❌      |                ❌                 |

## 🌐 Browsers

| Browser            | Minimum | Popup | Side panel          | Background     | Sign-in | Player host (planned) | Store                             |
| ------------------ | ------- | :---: | ------------------- | -------------- | ------- | --------------------- | --------------------------------- |
| Chrome             | 114     |  ✅   | ✅ `sidePanel`      | Service worker | ✅      | Offscreen document    | Chrome Web Store                  |
| Edge               | 114     |  ✅   | ✅ `sidePanel`      | Service worker | ✅      | Offscreen document    | Edge Add-ons or Chrome Web Store  |
| Firefox            | 142     |  ✅   | ✅ `sidebar_action` | Event page     | ✅      | Background page       | Firefox Add-ons                   |
| Opera and Opera GX | 74      |  ✅   | ✅ `sidebar_action` | Service worker | ✅      | Offscreen document    | Opera add-ons or Chrome Web Store |
| Safari for Mac     | 26      |  ✅   | ❌                  | Service worker | Not yet | After a spike         | App Store                         |
| Brave              | 114     |  ✅   | ✅ `sidePanel`      | Service worker | ✅      | Offscreen document    | Chrome Web Store                  |
| Vivaldi            | 114     |  ✅   | ❌                  | Service worker | ✅      | Offscreen document    | Chrome Web Store                  |

The minimum versions come from the APIs each build uses: `sidePanel` needs Chrome and Edge 114, MV3 service workers need Opera 74, and the Firefox and Safari minimums are set in the build. Sign-in uses `identity.launchWebAuthFlow`, which Safari doesn't have yet. The player host is where Spotify's Web Playback SDK will run for Premium accounts.

## 🚀 Get started

1. Install Encore from your browser's extension store 🧩.
2. Pin it to your toolbar 📌.
3. Click the icon and sign in with Spotify 🔑.

The stores are coming soon. Until then, you can build the extension yourself: see [Contributing](CONTRIBUTING.md).

## ❓ Questions

**Does the extension play the music?**

No. Spotify plays it, on your computer, phone, speaker or the Web Player. The extension shows the lyrics and controls playback.

**A song has no lyrics. What now?**

Write them in the lyric editor ✍️, then publish them to LRCLIB so the next person can sing along.

**Does it work on my phone?**

The extension runs in desktop browsers. With Spotify Premium, it can control the Spotify app on your phone 📱.

## 🔒 Privacy

You sign in on Spotify's own page, so the extension never sees your password 🔑. Your listening history stays on your device and only shapes your home page. Your settings and lyric drafts sync between your own browsers, and your lyrics go to LRCLIB only when you publish them. The extension talks to Spotify, LRCLIB and its own sync service, and nothing else.

## 💚 Credits

Lyrics come from [LRCLIB](https://lrclib.net), a free and open lyrics database.

Encore is not affiliated with, endorsed by or sponsored by Spotify. Spotify is a trademark of Spotify AB.
