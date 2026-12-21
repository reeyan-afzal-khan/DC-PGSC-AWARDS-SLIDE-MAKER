# Award Slide Maker

<img src="assets/logo.png" alt="Award Slide Maker" width="150" align="left" hspace="20" />

Animated nominee and winner slides for award ceremonies, made from an Excel list. Present them in the browser, or save them as editable PowerPoint slides or a video.

**[Open the slide maker →](https://reeyan-afzal-khan.github.io/DC-PGSC-AWARDS-SLIDE-MAKER/)**

[Make an event](#make-an-event) · [Workbook](#workbook) · [Present](#present) · [PowerPoint](#powerpoint) · [Sample deck](#sample-deck) · [Sample files](assets) · [Event videos and anthem](https://1drv.ms/f/c/50d3c3325ed2b7f3/IgDzt9JeMsPTIIBQWxUAAAAAATVSCPRUczTA4mBaxiXJsQs?e=xnGBNF)

<br clear="left" />

## Make an event

1. Open the slide maker and select **Play all** to watch the made-up sample event.
2. Select **Start a new event**. Set its name, awards and style in **Settings**. An award can have one winner, several recipients, ranked places, or a ranking by journal impact factor. A ranked award names each place on its nominee slide, such as “The second-place award goes to…”, and leaves earlier recipients out of the next lineup.
3. Download the **Blank workbook** from **Settings > Files**, fill it in, then select **Import Excel**.
4. Drop the photos on the page. They are matched by file name, such as `Jane Smith.jpg`.
5. Choose the winners and check the wording of each slide.

Nothing is uploaded: your event stays in your browser. **Save setup** makes a copy for another computer, and **Settings > Files > Template** keeps the awards and style for next year. Take your own music and video files along, because a setup only lists their names.

## Workbook

| Sheet | Columns |
| --- | --- |
| Nominees | **Full Name**, then one Yes/No column for each award. Optional: Programme, Department, Highlight, Score, Place |
| Submissions (optional) | **Candidate**, **Award category**, **Evidence and achievements**. Optional: Jury score |

Highlights, achievement lists and journal papers are drafted from the submissions, so check them before the event.

## Present

**Play all** runs the whole ceremony, and **Full screen** runs one award. Keep the setup page off the projector, because it shows the winners.

| Key | Action |
| --- | --- |
| Click, Enter, → | Next slide. With music, the first press fades it and the second moves on |
| ← | Go back |
| Space | Pause |
| B | Black screen |
| Esc | Leave |

No music is included. Add your own in **Settings > Music and video**: one track for the nominees and one for the winner. An award can have its own two tracks in **Settings > Awards > Music**, or none. You can also choose a video to play behind the winner, or turn off the moving background.

## PowerPoint

- **Save all awards** makes a full deck with the same animations and moving backgrounds, your own music if you added any, and speaker notes for the operator. **Nominees only** leaves out every winner.
- **Add to an existing deck** replaces the award slides in your own presentation and keeps all other slides.
- **Put the awards of a saved deck in a new order** moves each award's slides as they are, with their music, animations and any changes made in PowerPoint. Slides between awards stay in place, and notes that name the next award follow the new order. It is also in **Settings > Awards**.
- The moving portrait needs PowerPoint 2019 or Microsoft 365. Older versions show a fade.

## Sample deck

[DC-PG Awards - Sample.pptx](assets/DC-PG%20Awards%20-%20Sample.pptx) covers a whole ceremony with made-up people, from the welcome slide to the closing one. To use it for a new event:

1. Select **Home > Replace** and change 2026 to the new year.
2. Type the new names. For a photo, right-click the portrait and select **Change Picture**. PowerPoint crops it to fit.
3. Replace the clips on the safety briefing and anthem slides with the real videos.
4. In the slide maker, use **Add to an existing deck** to put your awards in place of the sample ones.

For one more slide of any kind, duplicate one that looks right: its background and animations come along. The notes below each slide say what to press and what to change.

The deck has no music. To add a track to a slide, select **Insert > Audio** and set **Animations > Start** to **With Previous**. Then tick **Loop until Stopped** and **Hide During Show** on the **Playback** tab.

## Repository

| Folder | Contents |
| --- | --- |
| `web/` | The tool, in plain JavaScript. It also works offline: open `web/index.html` |
| `theme/` | Slide artwork, moving backgrounds and `build.py`, which packs them into `web/` |
| `assets/` | Sample workbook, sample deck and logo |
| `.github/` | Publishes `web/` with GitHub Pages after each push to main |

Keep real event files in a folder named `event/`. Git ignores that folder, and every workbook, deck, video, sound and setup file except the samples and the moving backgrounds.
