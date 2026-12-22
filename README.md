# Award Slide Maker

<img src="assets/logo.png" alt="Award Slide Maker" width="150" align="left" hspace="20" />

Animated nominee and winner slides for award ceremonies, made from an Excel list. Present them in the browser, or save them as editable PowerPoint slides or a video.

**[Open the slide maker →](https://reeyan-afzal-khan.github.io/DC-PGSC-AWARDS-SLIDE-MAKER/)**

[Make an event](#make-an-event) · [Lucky draw](#lucky-draw) · [Workbook](#workbook) · [Present](#present) · [PowerPoint](#powerpoint) · [Sample deck](#sample-deck) · [Sample files](assets) · [Event videos and anthem](https://1drv.ms/f/c/50d3c3325ed2b7f3/IgDzt9JeMsPTIIBQWxUAAAAAATVSCPRUczTA4mBaxiXJsQs?e=xnGBNF)

<br clear="left" />

## Make an event

1. Open the slide maker and select **Play all** to watch the made-up sample event.
2. Select **Start a new event**. Set its name, awards and style in **Settings**. An award can have one winner, several recipients, ranked places, or a ranking by journal impact factor. A ranked award names each place on its nominee slide, such as “The second-place award goes to…”, and leaves earlier recipients out of the next lineup. A ranking by impact factor builds up from the lowest place to 1st. **Build up to 1st place** in **Settings > Awards** switches this on or off for any ranked award.
3. Download the **Blank workbook** from **Settings > Files**, fill it in, then select **Import Excel**.
4. Drop the photos on the page. They are matched by file name, such as `Jane Smith.jpg`.
5. Choose the winners and check the wording of each slide.

Nothing is uploaded: your event stays in your browser. **Save setup** makes a copy for another computer, and **Settings > Files > Template** keeps the awards and style for next year. Take your own music and video files along, because a setup only lists their names.

## Lucky draw

Open **Lucky draw** in the top bar. The 12 sample names let you rehearse immediately. Select **Participants** to expand or collapse the list and winner history. The panel starts closed, with counts visible on the button. Your first import replaces the sample and its practice results. The draw has its own list, separate from the awards, nominations and saved setups.

### Import a participant list

1. Select **Download draw template (.xlsx)** or use your own Excel or CSV file. Include one row per person. Use a full name for display and, if possible, a consistent email address or personal ID.
2. Select **Import Excel** or drop the file on the Lucky draw tab. Check the worksheet, headings and columns in the preview.
3. Check the eligible count and select **Use this list**. Reimporting replaces the list and keeps previous winners excluded.

People with the same name can win separately when identified by different IDs. Without an ID, matching names count as one person. Matching ignores case and extra spaces. Rows missing the selected name or ID are skipped. Keep the same identifier throughout the draw. The response number assigned by Forms changes with each submission, so it cannot identify repeat entrants.

### Load Microsoft Forms responses

Select **Microsoft Forms**. Paste a Forms link or the Excel link from **Share → Copy link** in OneDrive or SharePoint. If you already have the workbook open, skip the link. Keep the workbook private. The link opens Microsoft with your existing permissions. It does not give the draw permission to read the workbook directly. Excel sharing links are discarded when you close the dialog.

**Import once** works without a synced file. Copy the cells from Excel, including the headings, and paste them into **Paste cells here**. Select **Preview rows**. For an attendance table, copying just **Full Name** and **Metric ID** is enough. You can also use **Choose Excel file** for a downloaded copy. To update the list, paste the latest table or reimport it using the same identifier.

**Live updates** use the [Microsoft Forms results workbook](https://support.microsoft.com/en-us/forms/check-and-share-your-form-results).

1. Open the app directly in desktop Edge or Chrome over HTTPS. Select **Open workbook in Excel** for a shared workbook. With a Forms link, select **Open the form** as an editor, then **Responses → Open results in Excel**. Keep Excel open while collecting responses.
2. Sync that workbook to the event computer with OneDrive. For a group form, sync its SharePoint folder. A downloaded copy is a snapshot.
3. Select **Choose synced workbook** and grant read access to the file for this form. Verify the file and columns, then select **Start live updates**. If the form is anonymous, use your own required name and ID questions. A workbook with only column headings can wait for its first response.
4. Submit a test response before the event. Check that it appears in Excel and in **Remaining**. While the draw is visible the app checks the local file every 10 seconds. **Check now** and each spin reread it immediately. Microsoft and OneDrive can take longer to sync.

If access expires, use **Check now** to grant access again or reconnect under **Microsoft Forms**. If live sync is unavailable, export the latest responses and use **Import Excel**.

### Run the draw

Choose **Full screen** to hide the setup and lists and keep the screen awake. Then click **Spin the wheel**, press Space or Enter, or use a presenter remote. Esc exits. Each eligible person has the same chance. The browser selects one person with Web Crypto before the animation and saves the result immediately, even if the page reloads during a spin. New arrivals join on the next spin. With more than 100 people the wheel shows ranges of the entry numbers listed under **Participants**.

The wheel ticks as it turns, and a fanfare greets each winner. The page makes these sounds itself. Select **Mute** on the stage, or press M in full screen, to turn them off. Try one spin on the projector beforehand to set the volume.

If animation effects are turned off in Windows, each winner appears without a spin. Select **Spin it anyway** above the wheel to change that.

Use one browser on one event computer. **Winners** shows results in order. **Download winners** saves a CSV with names, selected IDs or emails and draw times. Keep it private. **Reset draw** makes everyone eligible again. **Clear list** also removes the local list and connection. Neither action changes the source workbook.

Run the draw tests with `node --test tests/draw.test.cjs` using Node.js 22 or newer.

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
