(how-to-work-with-debian-patches)=
# How to work with Debian patches


```{seealso}
TODO: The content from this page came from the [UMH](https://github.com/canonical/ubuntu-maintainers-handbook/blob/main/DebianPatch.md).
However, the {ref}`how-to-manage-patches` page from the Packaging Guide should also
be consulted to make sure they connect as appropriate, and that there is no
duplicate content.
```

All changes from the Debian version of a package (with the exception of files
inside the `debian` directory) must be applied in the form of a patch.


## Make a Debian patchfile

### Generate a patchfile with Quilt

You can use `quilt` to generate a patchfile like so:

```none
$ quilt new my-changes.patch
$ quilt add src/some_source_file.c
(modify the file)
$ quilt refresh
$ quilt pop -a
```

Unfortunately, this requires you to add the file to Quilt BEFORE you do any
modifications, so if you forget to do so, you're stuck.


### Generate a patchfile with Git

This method allows you to make your changes first, but you must be careful not
to include any changes in the `debian` dir.

Create the patchfile:

```none
$ git diff -- path/to/file1 path/to/file2 >debian/patches/my-changes.patch
```

Add the patchfile to the end of the series file:

```none
$ echo my-changes.patch >> debian/patches/series
```

Check the patchfile to make sure it's correct, because the next command will
wipe out your changes:

```none
$ git checkout path/to/file1 path/to/file2
```


(the-patchfile-header)=
## The patchfile header

The patchfile must have [a DEP3 header](https://dep-team.pages.debian.net/deps/dep3/). The
basic structure is:

```text
Description: <short description, required>
 <long description that can span multiple lines, optional>
Author: <name and email of author, optional>
Origin: <upstream|backport|vendor|other>, <URL, required except if Author is present>
Bug: <URL to the upstream bug report if any, implies patch has been forwarded, optional>
Bug-<Vendor>: <URL to the vendor bug report if any, optional>
Forwarded: <URL|no|not-needed, useless if you have a Bug field, optional>
Applied-Upstream: <version|URL|commit, identifies patches merged upstream, optional>
Reviewed-by: <name and email of a reviewer, optional>
Last-Update: 2018-05-10 <YYYY-MM-DD, last update of the meta-information, optional>
---
This patch header follows DEP-3: https://dep-team.pages.debian.net/deps/dep3//
```

Description
: While this can be multi-line, all subsequent lines after the first must be
  indented by a blank space character, and empty lines must start with
  blank space and a period (` .`).

Author
: Refers to code authorship, not patch authorship. Use the name of whoever
  wrote the original code in the patch.

Origin
: Where the code came from:

  * `upstream` = Points to code on the original software site or repository
  * `backport` = You had to change the code to fit an Ubuntu requirement
  * `vendor` = The code came from some vendor like Red Hat, SUSE, etc.
  * `other` = The code came from somewhere else

Bug
: Bug report on the upstream site, if any.

Bug-[Vendor]
: Bug report on a vendor's site. We should have one for Ubuntu, but often
  there will also be reports from other vendors like Debian, Red Hat, etc. Add
  them if they're readily available, but you don't need to go hunting for them.

Forwarded
: Information about where you sent the patch if it hasn't been upstreamed. Only
  useful for vendor-specific patches.

Applied-Upstream
: If the patch has already been applied upstream, link to it. This is not
  needed if you have Origin upstream.


### Check your changelog

You can use `dep3changelog` to verify the headers, as well as generate a
changelog entry.


### Automatic header generation

You can use `quilt` to automatically add a DEP-3 header:

```none
$ quilt header -e --dep3 my-changes.patch
```


## Best practice to maintain more easily over a long time

These are not required, but can be rather helpful in packages with many patches
and a long patch series. Even in simple packages it doesn't hurt to include so
it can become muscle memory.

First -- to be able to quickly follow patches back to the bug without opening
the file and reading the header. And furthermore to group sets of patches well
the following pattern for the file name emerged:

```none
debian/patches/lp-<bugnumber>-<patchindex>-<description>.patch`
```

Alternatively, a `lp<bugnumber>/<patchindex>-<description>.patch` format can be
used, as supported by automated tooling, such as `git-buildpackage patch-queue`.
To do that add the following `gbp pq` pseudo header into you patch-queue
commits:

```none
Gbp-Pq: Topic lp<bugnumber>
```

The one case where this naming scheme can be harmful is that you'd usually
not want to upstream this file name to Debian as the Launchpad bug does
not mean much there.

There is yet another way that developers often need to travel, which is
from the changelog to the patchfile. Sure that can be determined by
checking all the changed files in a commit, but it turns out to be rather
helpful to make the associated changelog entry related to a patch that was
added to follow the following pattern:

```none
  - d/p/<patch-name>: <what was fixed> (LP: #<bugnumber>)
```

With both in place, even very complex packages are easy to navigate from
changelog to patches and from files in `debian/patches/` to the
associated bugs.


## Verify the patchfile

Use `quilt` to apply the patches in order:

```none
$ quilt push -a
...
Applying patch 70_some-check.patch
patching file conf/some-script

Applying patch fix-something.patch
patching file src/a_source_file.c
patching file src/another_source_file.c

Applying patch my-changes.patch
patching file path/to/file1
patching file path/to/file2

Now at patch my-changes.patch
```

Now revert the patches:

```none
$ quilt pop -a
```

From here, `git status` should show the following:

```none
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git checkout -- <file>..." to discard changes in working directory)

    modified:   debian/patches/series

Untracked files:
  (use "git add <file>..." to include in what will be committed)

    .pc/
    debian/patches/my-changes.patch
```

`.pc` is the control directory for Quilt patches. Remove it manually before
committing.

```{note}
At this stage only the patch itself (here `debian/patches/my-changes.patch`)
is committed.
```

The updated {ref}`changelog <debian-directory-changelog>` (and maybe an updated
control file, in case {ref}`update-maintainer <debian-maintainer>` needs to be
run) will be committed later (all separately). This simplifies a later rebase.


(work-with-patches-using-git-buildpackage)=
## Work with patches using git-buildpackage

You can also use {command}`gbp pq` from {pkg}`git-buildpackage` to manage
patches for a `3.0 (quilt)` source package. It imports the patch series into
a Git patch-queue branch, with one commit per patch, and exports those commits
back to {file}`debian/patches/`. This workflow can be used to prepare
cherry-picked backports for a {ref}`standard SRU <howto-perform-standard-sru>`.

Set up {ref}`Ubuntu development tools <how-to-set-up-for-ubuntu-development>`,
including git-ubuntu, and install {pkg}`git-buildpackage` and {pkg}`devscripts`.
Start with a clean working tree and substitute the placeholders below.


### Create patch-queue commits with git-buildpackage

Clone the source package and create a branch from the target series'
unapplied development branch:

```none
$ git-ubuntu clone <package>
$ cd <package>
$ git switch -c <branch-name> pkg/ubuntu/<series>-devel
```

The series' development branch can include updates still in `-proposed`.
Check that it is the appropriate base for your upload (see
{ref}`how-to-handle-git-ubuntu-uploads`).

Import the existing series into a patch-queue branch:

```none
$ gbp pq import
```

This switches to the patch-queue branch with the existing patches applied.
To create a new patch, edit the upstream source files and commit the changes:

```none
$ git add <file-path>
$ git commit
```

Alternatively, to backport an upstream commit, add and fetch its repository,
then cherry-pick the commit:

```none
$ git remote add upstreamvcs <upstream-url>
$ git fetch upstreamvcs
$ git cherry-pick <upstream-commit>
```

Look for the upstream project in the `Homepage` field of
{file}`debian/control` or in {file}`debian/copyright`, then find its source
repository. The `Vcs-Git` and `Vcs-Browser` fields in {file}`debian/control`
usually point to the packaging repository, not necessarily upstream.

If there are conflicts, resolve them, stage the affected files and run
{command}`git cherry-pick --continue`. Add the header described below before
cherry-picking the next commit. Repeat in the required order.


### The patchfile header with git-buildpackage

The patch-queue commit message becomes the patch header. Amend the most recent
commit to add appropriate {ref}`DEP-3 fields <dep-3-patch-file-headers>`:

```none
$ git commit --amend
```

For a backport, include the upstream origin and any relevant bug references.
Preserve the upstream author and explain any changes needed for the backport.
For example:

```none
Origin: backport, <URL-to-upstream-commit>
Bug-Ubuntu: https://bugs.launchpad.net/bugs/<bug-number>

Gbp-Pq: Name <patch-name>.patch
```

Include a `Gbp-Pq: Name <patch-name>.patch` line to choose the exported
filename. Use a name that does not conflict with an existing patch.


### Naming patches with git-buildpackage

Follow the existing naming convention in {file}`debian/patches/`. As with
Quilt patches, a filename containing the bug number and a short description
can make the patch easier to find. The `Gbp-Pq: Topic` field described above
can group related patches in a subdirectory.


### Export patches and prepare the release

Export the patch queue back to the packaging branch:

```none
$ gbp pq export
```

Inspect the exported changes with {command}`git status` and
{command}`git diff`. Exporting can rewrite existing patches, and
{command}`git diff` does not show untracked patches. Support for DEP-3 in
{command}`gbp pq` is incomplete, so check the exported patch headers as well.
To discard unrelated changes while keeping the new patch, first stage each
new patch:

```none
$ git add debian/patches/<patch-name>.patch
$ git restore debian/patches/
```

The restore command discards all unstaged changes under
{file}`debian/patches/`. Edit {file}`debian/patches/series` to add any
missing patches in the correct order, then stage and review the result:

```none
$ git add debian/patches/series
$ git diff --cached
$ git status
```

Commit the staged patch and series changes with a sign-off:

```none
$ git commit -s
```

In the first line of the commit message, describe the change and include the
Launchpad bug reference, for example `(LP: #1234567)`. The `-s` option adds
a `Signed-off-by` line.

Generate changelog entries from the packaging branch's commit messages:

```none
$ gbp dch
```

If {command}`gbp dch` rejects the branch name, use
{command}`gbp dch --ignore-branch` or configure the packaging branch in
{file}`debian/gbp.conf`. Review {file}`debian/changelog`, including any
entries for earlier commits, and correct the version, target series, bug
references and formatting. See {ref}`write-the-changelog-entry` and the
{ref}`upload requirements <reference-upload-requirements>`.

Stage the changelog and commit the release:

```none
$ git add debian/changelog
$ debcommit -r
```

{command}`debcommit -r` also creates a release tag. Check your package's
workflow before creating or publishing that tag.


### Review backports

To compare a backport with its upstream commit, check out the merge proposal
branch and switch to its patch queue:

```none
$ gbp pq switch
```

If there is no patch-queue branch yet, run {command}`gbp pq import` from the
packaging branch. Fetch the upstream repository if the upstream commits are
not available locally. Use {command}`git log` to identify each patch-queue
commit, then compare it with its upstream commit:

```none
$ git range-diff <upstream-commit>^..<upstream-commit> \
    <patch-queue-commit>^..<patch-queue-commit>
```

Review the differences for every backport. If range-diff shows a commit as
removed and another as added instead of pairing them, inspect both commits
individually. Switch back to the packaging branch with
{command}`gbp pq switch` when finished.

## Further reading

* [Debian wiki - Using Quilt](https://wiki.debian.org/UsingQuilt)
* [Debian wiki - Using git-buildpackage](https://wiki.debian.org/PackagingWithGit)
