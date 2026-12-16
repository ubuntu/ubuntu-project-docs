(cups-test-plan)=
# CUPS test plan


## Description

Since the `autopkgtest` infrastructure is not suitable for print testing, we need
manual testing for updates to the `cups` packages.

These checks require a real printer and, for the desktop checks, a graphical
session.

Record the package versions, Ubuntu release, printer model, connection type,
and results.

Use a test printer and obtain permission before printing: these checks submit
jobs and consume paper.



## Preparation

1. Install the `cups` packages to be tested.

1. Connect a powered-on printer with paper loaded. Use USB or a network
   printer, as applicable.

1. In the terminal, check that the scheduler is running:

   ```sh
   lpstat -r
   ```

1. List the printers and their destinations. Select an existing enabled printer
   queue:

   ```sh
   lpstat -p -d
   ```

1. Set the `PRINTER` variable to that queue name in the terminal:

   ```sh
   PRINTER='your-queue-name'
   ```

1. Select any small PDF (1 or 2 pages for testing) and set `DOCUMENT` to its
   absolute path. For example:

   ```sh
   DOCUMENT="$HOME/test.pdf"
   ```



## Printer discovery and setup

1. For a USB printer, connect it. For a network printer, ensure that the computer
   and printer can communicate on the intended network.

1. Open the desktop printer settings and look for the printer.

1. Confirm that the printer appears with the expected name and is enabled in
   the settings as well as in `lpstat -p`.

Record whether discovery, queue creation, and the connection type worked.
Skip discovery if the printer or environment does not support it.



## Print and observe a job

1. Submit a print job and note the returned request ID:

   ```sh
   lp -d "$PRINTER" "$DOCUMENT"
   ```

1. Check the queue in desktop settings or list its jobs in the terminal:

   ```sh
   lpstat -o "$PRINTER"
   ```

1. Confirm the job leaves the active queue and the physical page prints with
   the expected content, orientation, and legibility.

1. If the printer supports duplex or color, print using those settings from an
   application's print dialog ({kbd}`Ctrl+P`) and verify the physical output.



## Hold and cancel

1. Submit a held print job and note the returned request ID:

   ```sh
   lp -d "$PRINTER" -o job-hold-until=indefinite "$DOCUMENT"
   ```

1. Verify the job is held in the queue and no page is printed for it.

1. Cancel the held job, replacing `REQUEST-ID` with that job's ID:

   ```sh
   cancel REQUEST-ID
   ```

1. Confirm the job disappears from the active queue and does not print.