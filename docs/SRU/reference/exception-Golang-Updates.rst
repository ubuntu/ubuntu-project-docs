.. _reference-exception-GolangUpdates:

.. _golang_updates:

Golang Updates
========================

This page describes the policy for updating the golang-X.Y source packages in
regard to upstream point releases. This is an exception to the standard SRU
process under the banner of the SRU "New upstream microreleases" exception.

.. _golang_background:

Background
----------

This outlines details of the toolchain and the current state of upstream
verification to prove that Go's minor point releases can be considered for a
Microrelease Exception.


The Go Project
--------------

The Go Programming Language (golang-X.Y source packages) provides the core
compiler, standard library, and tooling for building Go applications. Ubuntu
ships several Go versions side by side as golang-X.Y, with golang-defaults
selecting the default.

Upstream publishes point releases (for example 1.26.1, 1.26.2) at roughly
monthly intervals. They contain security fixes and fixes for serious problems.
Backporting individual patches through the SRU process is laborious and
error-prone for a compiler and runtime, and the toolchain is a build dependency
of a very large set of packages, including LXD, snapd, containerd and the
Kubernetes packaging.

Having an MRE for Go will ensure that users of Go, and the packages built with
it, receive timely critical and security updates.

.. _golang_scope:

Scope
-----

Covered:

-  Upstream point releases (X.Y.Z to X.Y.Z+n) of golang-X.Y versions that
   upstream still supports, meaning the two most recent major releases (N and
   N-1) per `the Go release policy <https://go.dev/doc/devel/release>`__.

Not Covered (these remain normal SRUs):

-  Introducing or backporting a new major version (for example golang-1.26)
   into an older Ubuntu series.
-  golang-X.Y versions that upstream no longer maintains. Fixes there remain
   Ubuntu-maintained patches.
-  New major or minor behaviour changes. These need special approval through
   the normal SRU process.

.. _golang_upstream_release_policy:

Upstream Release Policy
-----------------------

-  **Support window:** "Each major Go release is supported until there are two
   newer major releases." Fixes are prepared for the two most recent major
   releases (`release policy <https://go.dev/doc/devel/release>`__,
   `security policy <https://go.dev/doc/security/policy>`__).
-  **Minor release scope:** "A minor release is issued to address one or more
   critical problems for which there is no workaround (typically related to
   stability or security). The only code changes included in the release are
   the fixes for the specific critical problems. Minor releases preserve
   backwards compatibility as much as possible, and don't introduce new APIs."
   (`Go release cycle <https://go.dev/wiki/Go-Release-Cycle>`__)
-  **Backport policy:** "Our default decision should always be to not backport,
   but fixes for security issues, serious problems with no workaround, and
   documentation fixes are backported to the most recent two release branches."
   Backports are tracked as issues and approved by the release managers before
   inclusion. (`MinorReleases <https://go.dev/wiki/MinorReleases>`__)
-  Security process: security fixes follow a public, private or urgent track.
   Private-track fixes are pre-announced on golang-announce 3 to 7 days before
   release. Urgent fixes trigger an immediate dedicated release.
   (`security policy <https://go.dev/doc/security/policy>`__)

.. _golang_the_go_1_compatibility_promise:

The Go 1 Compatibility Promise
------------------------------

`The Go 1 compatibility promise <https://go.dev/doc/go1compat>`__ states that
Go programs that work today should continue to work with future point releases,
and that the same considerations apply to successive point releases.

The promise has documented limits:

-  Existing binaries continue to run, but because Go statically links binaries,
   archive packages must be rebuilt to pick up fixes from a point release.
-  Upstream reserves the right to break compatibility for security fixes and to
   fix bugs that violate the specification.
-  Toolchain behaviour (tools, flags, locations) may change in a point release,
   and performance is not guaranteed.

.. _golang_upstream_regression_testing:

Upstream Regression Testing
---------------------------

-  Upstream changes are tested through the Go LUCI CI (TryBots and SlowBots)
   before submission, and post-submit on the `Go build dashboard
   <https://build.golang.org/>`__.
-  The release branches are built across many OS and architecture combinations.
   Failures on first-class ports block releases (`porting policy
   <https://go.dev/wiki/PortingPolicy>`__). Other architectures, including
   riscv64, s390x and ppc64el, are secondary ports.
-  Release branch backports require explicit approval (CherryPickApproved) from
   release managers or code owners.

.. _golang_ubuntu_build_and_testing:

Ubuntu Build and Testing
------------------------

Build-time tests:

-  The golang-X.Y package runs the upstream test driver during the build:
   ``bash run.bash -k -no-rebuild`` (in ``override_dh_auto_test-arch``), which
   wraps ``go tool dist test``. It covers the standard library and cmd tests,
   cgo, race detector, runtime variants, API checks and the upstream ``test/``
   directory.
-  A small set of known flaky tests is skipped by patches in ``debian/patches``.
   Skips are tracked in the package and reviewed for each update.

Autopkgtests:

-  ``debian/tests`` has ``hello-world`` (a smoke test) and ``regression-test``,
   which runs the upstream ``cmd/internal/testdir`` suite against the installed
   binary packages.
-  Together with the build-time suite above, these are the tests required for
   each update. Furthermore consumer-side testing (for example CI of packages
   built with the proposed toolchain) may be added later as a separate effort.
   It is not a requirement of this exception.

.. _golang_known_limitations:

Known Limitations
-----------------

riscv64 build-time tests:

-  The Ubuntu build on riscv64 does not run the build-time test suite (the
   build runs with ``DEB_BUILD_OPTIONS=nocheck``).
-  Reason: limited availability of native riscv64 build hardware, and the
   runtime and reliability overhead of running the full test suite under
   emulation.
-  This is a known limitation, not an intended end state. It will be removed
   once native hardware is available for the build.
-  Mitigation: the same upstream release is tested on the other architectures in
   the Ubuntu build, and by upstream CI (riscv64 is a secondary port).

.. _golang_release_process:

Release Process
---------------

Go is a toolchain package, so the "Toolchain Updates" notes in the
package-specific notes apply:

1. Upload to the development series first (or confirm the fix is already
   there).
2. Build the update in the `Go updates PPA
   <https://launchpad.net/~ubuntu-toolchain-r/+archive/ubuntu/golang-sru>`__
   with -security enabled and without -updates or -proposed enabled.
3. Binary-copy the packages into -proposed and run the verification below.
4. After the usual verification and aging, release to both -updates and
   -security.

.. _golang_avoiding_breaking_changes:

Avoiding Breaking Changes (Due Diligence)
-----------------------------------------

Before each upload, the person preparing the SRU:

1. Reads the upstream release notes and the list of included fixes (the
   CherryPickApproved milestone for the version) and checks that all changes
   are bugfixes or security fixes.
2. Checks for toolchain behaviour changes that could affect builds (for example
   changes to the go command, compiler flags, GOTOOLCHAIN or GODEBUG defaults).
3. Records in the bug that this was done and calls out anything near the line.
4. If a release contains changes that do not fit a point release, it is uploaded
   only with special approval through the normal SRU process.

.. _golang_testing_and_verification:

Testing and Verification
------------------------

In addition to upstream verification, the proposed packages are verified in
-proposed as follows:

1. The build-time tests pass on every architecture where they run, with the
   Launchpad build logs linked in the bug. The riscv64 limitation is stated.
2. The autopkgtests of golang-X.Y pass on all architectures.
3. Any autopkgtest regression in other packages is investigated per the SRU
   process.
4. Any test skipped or failing is explained in the bug.

.. _golang_requesting_the_sru:

Requesting the SRU
------------------

Use a single process bug, not individual bugs per fix:

-  Request the SRU as usual per the SRU process.
-  Use the template below and fill in all TODOs.
-  Link the upstream release announcement and the Go release notes.
-  Call out any behaviour changes, and any CVEs fixed.

.. _golang_sru_template:

Proposed SRU Bug Template
-------------------------

.. code-block:: text

   This bug tracks an update for the Go toolchain packages, version TODO.

   This update includes bugfixes only, following the SRU policy exception defined at https://ubuntu.com/project/docs/SRU/reference/exception-Golang-Updates/

   [ Impact ]

     * Stable release update so not directly applicable; see the exception policy document.

   [ Major Changes ]

     * TODO: List the major changes (e.g., security CVEs, critical runtime bug fixes)
     * TODO: Link to the release notes on https://go.dev/doc/devel/release
     * TODO: state that the due diligence checks were done and list any behaviour changes.

   [ Test Plan ]

   See the Testing and Verification section of the exception policy.

   * Build log confirming that the build-time test suite ran and passed:
     - TODO link to Launchpad build log(s)
     - riscv64 does not run build-time tests; see Known Limitations
   * Test results:
     - TODO autopkgtest results and discussion for reverse dependencies.
   * TODO: explain any skipped or failing test and why it is acceptable.

   [ Where problems could occur ]

     * As a compiler and runtime, a regression can cause build failures in packages built with the toolchain, or runtime failures in Go programs built with it. Behavioural changes in the go command or compiler flags are the most likely cause of build breakage.
     * On riscv64 the build-time suite is not run, so a riscv64-specific regression would not be caught at build time.
   * TODO: add risks specific to this version, or list N/A with reasoning.

   [ Other Info ]

   * This is a recurring effort. Previous Go SRUs:
     - TODO verified bug links.
   * CVEs addressed by this update:
     - TODO list or N/A.
