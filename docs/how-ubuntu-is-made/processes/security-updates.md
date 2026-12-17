(security-updates)=
# Security updates

When a vulnerability affects a package in a supported Ubuntu release, the Ubuntu Security Team can publish a fix to that release's `-security` {term}`pocket`. Contributors can prepare and test a fix and ask the team to sponsor it.

The security impact determines whether a fix belongs in `-security`. For example, a bug that lets a user read another user's private files may qualify. For other fixes to a stable release, see {ref}`stable-release-updates`. The Security Team documents its [criteria for security updates](https://documentation.ubuntu.com/security-team/content/explanation/updating/), and the [security support table](https://documentation.ubuntu.com/security/security-updates/) lists coverage by release and archive component.

If you're reporting a vulnerability that isn't public yet, follow the [Ubuntu Security disclosure and embargo policy](https://ubuntu.com/security/disclosure-policy) so the team can coordinate the fix before disclosure.


(prepare-a-security-update)=
## Prepare a security update

1. Identify the affected source package and releases. If the vulnerability has a CVE ID, check the [Ubuntu CVE record](https://ubuntu.com/security/cves) for the status of each release.
2. Find the upstream fix if one is available. For each release you're fixing, start with the package version currently available in that release and backport the changes needed to address the vulnerability.
3. Build and test the updated package for each target release. Where possible, reproduce the issue with the original package, repeat the test with the fix, and check that normal use still works.


(submit-a-fix-for-security-sponsorship)=
## Submit a fix for security sponsorship

For a public vulnerability, use the existing Launchpad bug for the affected Ubuntu source package, or open one if needed. Attach a `debdiff` for each release you're fixing and label it with the release name. Include the CVE ID and upstream fix if available, the package versions you tested, and your test results. See {ref}`Submitting the fix <submitting-the-fix>` for an example of how to generate a `debdiff`.

When the patches are ready for review, subscribe [Ubuntu Security Sponsors](https://launchpad.net/~ubuntu-security-sponsors) (`ubuntu-security-sponsors`) to the bug. A sponsor reviews the patches and test results and may ask for changes on the bug. After review, the Ubuntu Security Team can publish the approved update to the affected release's `-security` pocket.


(report-a-security-update-regression)=
## Report a security update regression

If a published security update breaks something that worked before, file a Launchpad bug against the affected Ubuntu package. Include the Ubuntu release, the working and affected package versions, and steps to reproduce the problem. Subscribe the [Ubuntu Security Team](https://launchpad.net/~ubuntu-security) (`ubuntu-security`) so the team that published the update sees the report.
