(cups-test-plan)=
# CUPS test plan

## Description
Since the autopkgtest infrastructure is not suitable for print testing, we will require 
manual testing for updates to 'cups'.

These checks require a real printer and, for the desktop checks, a graphical
session.

Record the package versions, Ubuntu release, printer model, connection type,
and results. 

Use a test printer and don't forget to obtain permission before printing, these
checks submit jobs and consume paper.

## Preparation

- Install the CUPS packages to be tested and connect a powered-on printer with
  paper loaded. Use USB or a network printer, as applicable.
- In the terminal, run `lpstat -r` and check that the scheduler is running.
- Run `lpstat -p -d` and select an existing enabled printer queue. Set
  `PRINTER` to that queue name in the terminal:

  ```sh
  PRINTER='your-queue-name'
  ```

- Select any small PDF(1 or 2 pages for testing) and set `DOCUMENT` to its
  absolute path, for example `DOCUMENT="$HOME/test.pdf"`.

## Printer discovery and setup

1. For a USB printer, connect it. For a network printer, ensure that the computer
   and printer can communicate on the intended network.
2. Open the desktop printer settings and look for the printer.
3. Confirm that the printer appears with the expected name and is enabled in 
   the settings as well as in `lpstat -p`.

Record whether discovery, queue creation, and the connection type worked. 

Skip discovery if the printer or environment does not support it

## Print and observe a job

1. Run `lp -d "$PRINTER" "$DOCUMENT"` and note the returned request ID.
2. Check the queue in desktop settings or with `lpstat -o "$PRINTER"`.
3. Confirm the job leaves the active queue and the physical page prints with
   the expected content, orientation, and legibility.
4. If the printer supports duplex or color, print using those settings from an
   application's print dialog(`ctrl+p`) and verify the physical output.

## Hold and cancel

1. Run `lp -d "$PRINTER" -o job-hold-until=indefinite "$DOCUMENT"` and note
   the returned request ID.
2. Verify the job is held in the queue and no page is printed for it.
3. Run `cancel REQUEST-ID`, replacing `REQUEST-ID` with that job's ID.
4. Confirm the job disappears from the active queue and does not print.
