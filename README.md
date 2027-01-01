<div align="center">

<img src="icons/icon128.png" alt="Huskie icon" width="96">

# Huskie

### The browser dog that does tricks: control Chrome with your voice.

[![Download v2.2](https://img.shields.io/badge/Download-v2.2-b4552d?style=for-the-badge)](https://github.com/K-aligrapher/Huskie/archive/refs/tags/v2.2.zip)

![Version](https://img.shields.io/badge/version-2.3-3a2c20)
![Chrome](https://img.shields.io/badge/Chrome-116+-4285F4?logo=googlechrome&logoColor=white)
![Manifest](https://img.shields.io/badge/Manifest-V3-8a6a48)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)


[Screenshots](#screenshots) · [Install](#install) · [Commands](#commands) · [How it works](#how-it-works) · [Privacy](#privacy-and-permissions) · [Contributors](#contributors)

</div>

---

## Highlights

- **Wake word:** switch it on and Huskie naps until you say "hey huskie".
- **A companion, not a mic button:** Huskie naps when off, perks up to listen, smiles when a trick works and tilts his head when it doesn't.
- **Multi-step commands:** "open new tab and search huskies" runs as one request.
- **Stays with you:** the side panel keeps listening while you switch tabs.
- **YouTube and search:** play a song by name, or open the first search result.
- **Treats and paw trail:** successful commands earn treats, and recent commands are listed.
- **No build step:** plain JavaScript with no dependencies.

## Screenshots

<div align="center">

<table>
<tr>
<td width="50%" align="center"><img src="docs/images/asleep.png" alt="Huskie asleep" width="300"><br><sub><b>Asleep:</b> tap to wake him.</sub></td>
<td width="50%" align="center"><img src="docs/images/listening.png" alt="Huskie listening" width="300"><br><sub><b>Listening:</b> your words appear as you speak.</sub></td>
</tr>
<tr>
<td width="50%" align="center"><img src="docs/images/success.png" alt="Huskie after a successful command" width="300"><br><sub><b>Good boy:</b> a treat and a paw print.</sub></td>
<td width="50%" align="center"><img src="docs/images/confused.png" alt="Huskie confused by a command" width="300"><br><sub><b>Confused:</b> when he doesn't know the trick.</sub></td>
</tr>
</table>

</div>

## Install

### 1. Download from GitHub
1. [Download the zip](https://github.com/K-aligrapher/Huskie/archive/refs/tags/v2.2.zip).
2. Right-click the file, choose **Extract All** and pick a folder you will keep. Chrome runs Huskie from this folder, so don't delete or move it.

### 2. Load it into Chrome
1. Type `chrome://extensions` in the address bar and press Enter.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the extracted folder that contains `manifest.json`. It may be one folder inside another.

### 3. Pin it
1. Click the **puzzle piece** icon next to the address bar.
2. Click the **pin** next to Huskie.

### First use
Click the Huskie icon to open the side panel, then tap the husky. If a tab asks for the microphone, choose **Allow**, close that tab and tap the husky again.

## Wake word and shortcut

- **Shortcut:** press `Alt+Shift+H` to open Huskie. You can change it at `chrome://extensions/shortcuts`.
- **Wake word:** tick **Wait for "hey huskie"**, then tap the husky once. He naps until you say "hey huskie", and goes back to sleep after 10 seconds of quiet.

The side panel must stay open, and the microphone stays on while he naps.

## Commands

Say one command, or chain several with **and** or **then**. You can also type them in the box at the bottom of the panel.

> **"Open new tab and search huskies, then click the first link"**

<table>
<tr>
<td width="50%" valign="top">

### Search and play
| Say | Result |
| :-- | :-- |
| `search salt and pepper` | Google search |
| `search lofi on YouTube` | YouTube search |
| `play humsafar song` | Plays from YouTube |
| `click the first link` | Opens a result |
| `open github.com` | Visits a site |

</td>
<td width="50%" valign="top">

### Tabs and navigation
| Say | Result |
| :-- | :-- |
| `open new tab` | New tab |
| `close tab` | Closes the tab |
| `reopen closed tab` | Restores it |
| `open the 4th tab` | Jumps to a tab |
| `go to the YouTube tab` | Finds it by name |
| `go back` / `refresh` | Navigates |

</td>
</tr>
<tr>
<td width="50%" valign="top">

### On the page
| Say | Result |
| :-- | :-- |
| `scroll down` | Scrolls |
| `click sign in` | Presses a button |
| `type Hello World` | Fills a text box |
| `press enter` | Submits it |
| `find privacy` | Finds text |

</td>
<td width="50%" valign="top">

### View and media
| Say | Result |
| :-- | :-- |
| `zoom in` / `zoom out` | Changes zoom |
| `dark mode` | Toggles dark page |
| `reading mode` | Removes clutter |
| `pause` / `mute` | Controls media |
| `read aloud` | Reads the page |

</td>
</tr>
</table>

<details>
<summary><b>More commands</b></summary>
<br>

`open history` · `open downloads` · `unmute` · `full screen` · `next video` · `take a screenshot` · `bookmark this page` · `translate to Hindi` · `stop listening`

</details>

## How it works

```mermaid
flowchart LR
    A([Your voice]) --> B[Side panel<br>speech recognition]
    B --> C[parser.js<br>sentence to actions]
    C --> D[actions.js<br>Chrome APIs]
    D --> E([Browser does the trick])
```

```
Huskie/
├── manifest.json        Extension settings and permissions
├── sidepanel.html       Panel layout and the husky drawing
├── sidepanel.css        Theme and moods
├── sidepanel.js         Speech recognition and command queue
├── parser.js            Turns a sentence into actions
├── actions.js           Runs each action
├── background.js        Opens the panel from the toolbar
├── permission.html/.js  Microphone access
├── icons/               Extension icons
└── test.js              Tests, run with: node test.js
```

## Privacy and permissions

Huskie has no server of its own. It uses Chrome's speech recognition, which sends audio to Google to turn it into text.

| Permission | Used for |
| :-- | :-- |
| `sidePanel` | Showing the Huskie panel |
| `tabs`, `sessions` | Opening, closing, switching and reopening tabs |
| `scripting` and all sites | Scrolling, clicking and typing on the current page |
| `bookmarks` | Bookmarking a page |
| `browsingData` | Clearing the cache |

## Troubleshooting

<details>
<summary><b>The microphone does not start</b></summary>
<br>
Allow access in the tab Huskie opens, or check <code>chrome://settings/content/microphone</code>.
</details>

<details>
<summary><b>"Couldn't run this action on the current page"</b></summary>
<br>
Chrome blocks extensions on its own pages, such as <code>chrome://settings</code> and the blank new tab. Try a normal website.
</details>

<details>
<summary><b>Changes do not show up</b></summary>
<br>
Click reload on Huskie in <code>chrome://extensions</code>, then reopen the panel.
</details>

## Roadmap

Next release: **custom tricks**, where you teach Huskie your own phrases.

## Contributors

<div align="center">

<table>
<tr>
<td align="center" width="180"><a href="https://github.com/K-aligrapher"><img src="https://github.com/K-aligrapher.png" width="80" alt="K-aligrapher"><br><b>K-aligrapher</b></a></td>
<td align="center" width="180"><a href="https://github.com/jnavyabhargavi"><img src="https://github.com/jnavyabhargavi.png" width="80" alt="jnavyabhargavi"><br><b>jnavyabhargavi</b></a></td>
</tr>
</table>

</div>

---

<div align="center"><sub>Huskie · Voice control for Chrome, built with plain JavaScript</sub></div>
