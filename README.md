# Award Slide Maker

Make animated nominee and winner slides for an award ceremony from an Excel list. Set up your own awards, choose the winners, present in full screen, and save everything as editable PowerPoint slides or as a video.

The tool is one web page. There is nothing to install, it works offline, and your files never leave your computer. It began as the slide maker for the DC-PGSC Awards 2026, and the sample event uses that template.

## Start

1. Download this repository and open **web/index.html** in Edge or Chrome.
2. A sample event with made-up nominees opens. Select **Play all** to watch it.
3. Select **Import my workbook** to use your own list, or **Start a new event** to begin with one empty award.

Your work is kept in the browser between visits. **Save setup** writes a copy that you can open on another computer with **Load setup**. Music and video files are not part of it, so choose those again there.

## Prepare an event

1. **Name the event.** Open **Settings** and fill in the event label, organisation, opening slide and closing slide.
2. **Add the awards.** Each award has its own title, reveal and way of choosing recipients:

   | Who receives it | Use it for |
   | --- | --- |
   | One winner | A single recipient, chosen by you |
   | Several recipients, no ranking | Service or appreciation awards |
   | Ranked places | 1st, 2nd and 3rd, or your own names such as Gold and Silver |
   | Ranked by journal impact factor | Research awards. You set the minimum factor and the indexing |

   Winners can be revealed one at a time with a pause before each, or after one slide that shows everyone. An award can also build up to 1st place, accept only some programmes or roles, and add achievement slides after the winner. One nominee slide fits up to 24 people.
3. **Choose the style.** Pick a colour style or your own two colours, a heading font, a background picture and a logo. Music and a video behind the winner are optional.
4. **Import the nominees.** **Settings > Files > Blank workbook** gives you an Excel file with a column for each award. Fill it in and select **Import Excel**.
5. **Add the photos.** Name each picture after its nominee, then drop them all on the page or use **Match photos**. Nominees without a photo get their initials.
6. **Choose the winners**, then check the wording and preview each award.

For next year, **Settings > Files > Template for future events** saves the awards, wording and style without any nominees.

## The workbook

Any workbook or CSV file with a header row and a name column will do. The tool finds the right sheet and asks when a column does not match an award.

| Sheet | Columns |
| --- | --- |
| Nominees | **Full Name**, then one column for each award with Yes or No. Programme, role, department and organisation are optional. A single **Award** column with one row for each nomination also works, and so do **Highlight**, **Score** and **Place** columns |
| Submissions (optional) | **Candidate**, **Award category** and **Evidence and achievements**. Submission status and jury score are optional |

From the submissions, the tool drafts a highlight for each winner, the list for the achievement slides, and the journal papers with their impact factors. It only reads what the workbook says, so check every draft against the original evidence before the event.

To see a filled example, open [DG-PG Awards - Sample.xlsx](assets/DG-PG%20Awards%20-%20Sample.xlsx). When you import a newer version of your own workbook, choose **Update this event** to keep the photos, winners and edits.

## Present

Select **Play all** for the whole ceremony or **Full screen** for one award. Keep the setup page off the projector, because it shows the winners.

| Key | Action |
| --- | --- |
| Click, Enter, →, ↓, Page Down | Continue |
| ←, ↑, Page Up, Backspace | Go back |
| Space | Pause or resume |
| B | Black screen |
| Escape | Leave full screen |

Each winner stays on screen until you continue. To run on a timer, change **Nominee slide** and **After each winner** above the preview.

## Save to PowerPoint

- **Save all awards** creates one deck with the opening slide, every award and the closing slide. **Save this award** creates just one.
- **Nominees only** creates slides without any winner details, for sharing before the event.
- **Add to an existing deck** replaces the award slides in a presentation you already have, or inserts new ones. All other slides, notes and videos stay as they are, and the tool saves a new file. Try it with [DC-PG Awards - Sample.pptx](assets/DC-PG%20Awards%20-%20Sample.pptx).
- **Save video** records the current award in real time. Each winner stays for 15 seconds unless you set another time.
- **Download the winners list** gives a CSV file for certificates or a mail merge.

Text, photos and animations stay editable. The moving portrait uses the Morph transition, which needs PowerPoint 2019 or Microsoft 365. Older versions show a fade. The standard heading font comes with Microsoft Office, so choose another one in **Settings > Style** if the event computer does not have it. Play the saved deck once on that computer before the ceremony.

## Keep event files private

Workbooks, setups, photos and exported decks hold personal data. Keep them outside this repository or in a folder called **event/**, which Git ignores along with every workbook, deck and setup file except the samples. The published website contains only the tool and the sample event.

The videos and anthem from the 2026 event are available [on OneDrive](https://1drv.ms/f/c/50d3c3325ed2b7f3/IgDzt9JeMsPTIIBQWxUAAAAAATVSCPRUczTA4mBaxiXJsQs?e=xnGBNF).

## Folders

```text
assets/   Sample workbook and sample presentation, both fictional
theme/    Background, ring, logo and slide master, with the script that packs them
web/      The tool
.github/  Publishes web/ with GitHub Pages after each push to main
```

The tool is plain JavaScript without packages or a build step. Each file in **web/** has one job:

| File | Job |
| --- | --- |
| rules.js | Award types, ranking, photo layouts and reveal order. The sample event is defined here |
| model.js | The event being edited, reading setup files, and the slides of each award |
| workbook.js, achievements.js | Reading the workbook and drafting achievement lists |
| look.js, scene.js | Colours and pictures, and one description of each slide for both the preview and PowerPoint |
| slides.js | Writing PowerPoint files |
| show.js | Playback, full screen, music and video recording |
| editor.js, settings.js | The page and the settings window |
| office.js | Reading and writing the ZIP and XML inside Office files |
| theme.js | Generated. Run `python theme/build.py` after changing **theme/** or the sample workbook |
