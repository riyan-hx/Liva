# Visual references

`reference/` holds PNG exports of every screen in the Figma file
[Lumid-Liva](https://www.figma.com/design/SUkKMRov3hS88LhrXJeyTN/Lumid-Liva), page **Screens**,
exported 2026-12-08 at 1× (1728 px wide). Build each screen against its PNG; re-export when Figma changes.

| File                    | Figma node | Screen                                     |
| ----------------------- | ---------- | ------------------------------------------ |
| 00a-sign-in.png         | 6:2158     | Onboarding · Sign in                       |
| 00b-connect.png         | 6:2172     | Onboarding · Connect calendar/mail         |
| 00c-season-goal.png     | 6:2214     | Onboarding · Season goal                   |
| 00d-week-drafted.png    | 7:2182     | Onboarding · Week drafted                  |
| 01-today.png            | 1:303      | Today (Home) — source of truth for styling |
| 01a-todo-states.png     | 1:973      | Task row states                            |
| 01b-unfinished.png      | 1:4501     | Today › Unfinished                         |
| 01c-empty.png           | 5:3390     | Today · Empty day                          |
| 01d-command-palette.png | 5:4328     | ⌘K palette                                 |
| 02-planner.png          | 1:1601     | Planner                                    |
| 03-focus.png            | 7:2964     | Focus mode                                 |
| 04-goals.png            | 1:2446     | Goals                                      |
| 04b-add-goal.png        | 8:2661     | Goals › Add goal                           |
| 05-notes.png            | 1:2861     | Notes                                      |
| 05b-recording.png       | 7:2995     | Notes › Recording                          |
| 06-content.png          | 1:3428     | Content                                    |
| 07-coach.png            | 1:3241     | Coach                                      |
| 08-settings.png         | 8:2884     | Settings                                   |

Playwright runs at the same 1728×1028 viewport (`playwright.config.ts`), so screenshots can be
compared side by side from M1 on.
