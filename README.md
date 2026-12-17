# DC-PGSC Awards Slide Maker

Build and run the DC-PG Awards 2026 selector offline. Choose recipients privately, preview the reveals and export the award slides or the full event presentation.

## Try the sample

On Windows with Python 3.10 or newer, double-click [Try sample.cmd](samples/Try%20sample.cmd) or run `Start.cmd --sample`. Open **local/sample.html** in Edge or Chrome if needed. The sample has four fictional nominees. Its saved selections stay separate from the live event and from earlier sample rosters.

1. Review the [sample workbook](samples/DG_PGSC_Awards_Sheet.xlsx). Its 13 nominations cover one Masters and two PhD Research Excellence entries, four High Impact entries and three each for Innovation and Leadership. The launcher reads the workbook automatically. To start over, use **Import Excel** and choose the same file.
2. Choose the recipients below in order. Leave layout and playback at their defaults. Select **Play all five** to preview the result.
3. Select **Save full deck** and supply the original [sample presentation](samples/DC-PG%20Awards%20-%20Sample.pptx). Save the download under a new name. Use the original template each time.

| Award | Selection for the example |
| --- | --- |
| Masters | Mira Tan |
| PhD | Arun Vale |
| High Impact | Automatic. Leena Park (7.2) followed by Mira Tan (3.5) |
| Innovation | Leena Park, then Arun Vale |
| Leadership | Kian Noor, then Mira Tan |

The example replaces slides 9–27 with 19 award slides. Mira has one achievement slide and Arun has two. Each multi-recipient reveal removes the previous winner from the roster. Slide 3 contains a four-second playback test. Use the actual event presentation for the safety briefing and anthem. The sample uses initials and the bundled artwork so it works offline without the private photos and background videos.

### Prepare your own workbook

Make a copy outside the repository. Keep the worksheet names, headers and column order. In **Cleaned Nominees**, edit the names, programmes and Yes/No flags. Copy the templates from **Award Criteria** into column D of **Full Submissions** under the corresponding numbered name. Use your award year for **20xx**. The fictional examples use 2026. Replace each example DOI, date and link. Match each submission status to its nomination flag, then compare **Nominations** and **Submitted** for each person on the dashboard.

- **Research Excellence** covers work published in the award year. A short opening sentence can serve as a winner highlight. Follow the book chapter, conference and journal formats. Identify joint work by its entry number to avoid listing it twice. Include authorship position and a Google Scholar profile.
- **High Impact** uses a separate journal block per paper. Confirm publication in the award year and that the student and supervisor are the first two authors in either order. The selector ranks Web of Science Q1 papers with impact factors above 3.0. Leena’s 7.2 paper outranks her 4.2 paper, so she appears once. Arun’s score is exactly 3.0 and Kian’s paper is Q2, so neither qualifies.
- **Innovation** uses one numbered block per achievement. Give the type, venue or partner, date, impact and supporting evidence.
- **Leadership** uses one block per contribution. State the role, initiative, impact on others and service period. Confirm the student was outside the DC-PGSC cabinet.

The **Validation** column shows example review notes. Check the original evidence, publication dates, author order and cabinet status yourself before selecting recipients. The selector reads the supplied information and does not contact publishers or authenticate links.

## Start on Windows

1. Double-click **Start.cmd** with Python 3.10 or newer installed. No Python packages, Node installation or server are needed to run the editor.
2. Use Edge or Chrome. If your default browser is different, open **local/DC-PG Awards 2026 - All awards selector.html** directly in Edge or Chrome.
3. The editor starts with the event selector’s saved roster when available. Each browser can restore a previous session for this file. Choose **Load setup** to bring across private selections from another file or computer.
4. For a newer roster, save your setup first. Select **Import Excel** or drop the saved workbook onto the page. This starts a new selection. **Use updated roster**, when offered, retains matching choices from an older setup.
5. Review **Papers** and **Edit**. Use **Match photos** for multiple portraits, or assign one image through **Edit**. Review initials and ambiguous filename matches.
6. Choose recipients and **Save setup**. Keep the setup screen off the projector.

The generated page contains local images and submission excerpts. Keep it private along with Excel files, saved setups and exports. The browser does not write back to the workbook.

## Present the awards

| Order | Award | Selection |
| --- | --- | --- |
| 1 | Research Excellence, Masters | One recipient, followed by research achievements |
| 2 | Research Excellence, PhD | One recipient, followed by research achievements |
| 3 | High Impact Research Paper | Multiple recipients, highest qualifying impact factor first |
| 4 | Research Innovation and Translation | Multiple recipients, manual order or highest score first |
| 5 | Leadership and Departmental Services | Multiple recipients, manual order or highest score first |

High Impact requires a named journal, **Web of Science Q1** and an impact factor **above 3.0** on the same paper. Each person appears once with their highest qualifying score. Confirm the journal, date and subject quartile in **Papers**. The editor uses submitted evidence and operator corrections. The workbook’s Validation column is a separate review aid.

Use **Layout** and **Nominee order** to arrange each category independently of reveal order. The announcement fades in while the nominees remain visible. Each portrait moves to the same winner position. **Wait for presenter** holds the reveal during the stage walk. Continue to see the next roster without earlier recipients. You can also set a timer and change reveal speed.

In **Research achievements**, put one item per line. Separate the work and venue with a spaced em dash. **Update from Excel** refreshes just that recipient’s research evidence. A blank list skips those pages.

- **Play all five** starts at Masters. In full screen, click or press Right, Enter or Page Down to continue. Left or Page Up goes back. Space pauses or resumes. Escape returns to setup.
- **Save full deck** asks for the saved 40-slide PowerPoint. Select the latest event presentation containing the safety briefing on slide 3. Opening slides 1–8 and closing slides 28–40 are retained. The award section replaces slides 9–27. Check slide timings and play the briefing in desktop PowerPoint before the event.
- **Save all awards** creates a smaller editable file. **Nominees only** produces a five-slide backup. **Save video** records the current category in real time.

## Local files

Keep the large presentation, portraits and private data in the event folder next to the repository.

```text
Desktop/
  DC-PGSC-AWARDS-SLIDE-MAKER/
    Start.cmd
  DC-PGSC Awards/
    DC-PG 2026 - Rehearsal - Full deck.pptx
    DC-PG Awards 2026 - All awards selector.html
    DG_PGSC_Awards_Sheet.xlsx
    DC_logo_transparent.png
    Nominants/
```

The launcher reads the known reveal media from the PowerPoint, even if PowerPoint has renumbered the media files. The existing selector supplies the roster snapshot, curated portraits and highlight text, and can provide the reveal media if needed. The full deck is read again when you select it for export. Save edits in PowerPoint before choosing the file.

Without the selector, a nearby saved workbook supplies the roster. Without either source, import Excel or add nominees manually. Without the reveal videos, the app uses the bundled background and ring artwork. The [event videos and UTP anthem on OneDrive](https://1drv.ms/f/c/50d3c3325ed2b7f3/IgDzt9JeMsPTIIBQWxUAAAAAATVSCPRUczTA4mBaxiXJsQs?e=xnGBNF) are available separately.

To refresh the starting roster from the workbook or use another folder, run either command from PowerShell in the repo. A saved browser session still takes priority. Use **Import Excel** for an already-open session.

```powershell
.\Start.cmd --refresh
.\Start.cmd --folder "D:\Awards" --template "D:\Awards\Full event.pptx" --workbook "D:\Awards\DG_PGSC_Awards_Sheet.xlsx"
```

## Development

- **web/** contains the editor, workbook reader, rules, animations and PowerPoint writer. Its HTML file is the page template.
- **theme/** holds reusable artwork and editable slide layouts.
- **tools/** compiles the theme and assembles the offline page.
- **tests/** contains rule, build and optional full event checks.
- **samples/** contains the example launcher, fictional roster and working presentation template.
- **local/** is generated and ignored by Git. Run the launcher again after editing source files.

```powershell
python -B tools/build.py
python -B -m unittest discover -s tests
node tests/test_rules.js
```

The optional integration test uses Playwright for Node and installed Microsoft Edge. With the event files in place, run `node tests/event.mjs` after a default build. It compares all five initial previews with the event selector, imports the current workbook, makes temporary selections and checks the exported deck including a SHA-256 comparison of the embedded briefing. Playwright discards the test download when it closes.

