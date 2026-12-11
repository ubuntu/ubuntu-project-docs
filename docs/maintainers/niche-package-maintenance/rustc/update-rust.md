(how-to-update-rust)=
# How to update Rust

This guide details the process of creating a new versioned `rustc` Ubuntu package for a new upstream Rust release.

- To see the process of {term}`backporting <backport>` Rust, consult the {ref}`how-to-backport-rust` guide instead.
- To see the process of fixing an existing Rust package, consult the {ref}`how-to-patch-rust` guide instead.

:::{attention}
This is _not_ a guide for updating your system's Rust toolchain. This guide is intended only for Ubuntu toolchain package maintainers seeking to add new Rust versions to the Ubuntu Archive.
:::

## Background

The `rustc` {term}`source package`, which provides {term}`binary packages <binary package>` for the Rust toolchain, is a _versioned_ package. This means that a new source package is created for every Rust release (e.g., {lpsrc}`rustc-1.83` and {lpsrc}`rustc-1.84`).

These packages are maintained largely in order to support building other Rust packages in the {term}`Ubuntu archive`. Rust developers seeking to work on their own Rust programs typically use the [`rustup` snap](https://snapcraft.io/rustup) instead.

The default Rust toolchain version used to build Rust packages in the archive is denoted using the {lpsrc}`rust-defaults` package.

---

## High-Level Summary of the Update Process

A typical `rustc` update goes through the following steps:

1. The source code of the new Rust version is downloaded from upstream, overwriting the old upstream source code.
1. The existing package {term}`patches <patch>` are refreshed so they apply properly onto the new Rust source code.
1. Unnecessary {term}`vendored <vendored dependency>` dependencies are pruned.
1. The upstream Rust source is re-downloaded with the new list of files to yank out, overwriting the source code once again, but with the unnecessary files removed.

---

```{include} common/substitution-terms.md

```

```{include} common/local-repo-setup.md

```

## The Rust Update

This section details the process of the actual Rust package update, which is repeated every time a new upstream Rust release comes out.

(updating-rust-creating-a-bug-report)=

### Creating a Bug Report

In order to publicly track the progress and status of the update, you must create a bug report on Launchpad. The type of bug report you create depends on whether or not this Rust version will be the default for the current {term}`devel` release.

#### Bug report for the default release

If this Rust version is the target `rust-defaults` version for devel, then you should create a bug under [`rust-defaults`](https://launchpad.net/ubuntu/+source/rust-defaults). This is because you will eventually need to update `rust-defaults` to point to this new Rust version. As an example, consult this real-life `rust-defaults` {lpbug}`bug report <2109761>`.

#### Bug report for non-default releases

If this Rust version is _not_ the target default for devel, then the process is closer to adding a [new package](https://wiki.ubuntu.com/UbuntuDevelopment/NewPackages) to the archive in general. You can create a general Ubuntu bug tagged with `needs-packaging` and Wishlist importance. A real-life bug report for `rustc-1.86` can {lpbug}`be found here <2117513>`. Notice that it is targeted to the appropriate {term}`series` and tagged accordingly.

### Setting Up

You're now ready to start work on the next Rust version. To begin, you must create a new Git branch titled `merge-<X.Y>`. All new Rust branches for devel use this naming convention.

First, make sure you're on the previous version's branch:

<!-- TODO(Ruan): Run these and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git fetch --all
git checkout merge-<X.Y_old>
```

Create your new branch, then upload it to your personal Git repo:

<!-- TODO(Ruan): Run these and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git checkout -b merge-<X.Y>
git push <lpuser> merge-<X.Y>
```

### Getting the New Upstream Rust Source

In this step, you get the source code of the new Rust version. The {term}`watch file`, `debian/watch`, automates this process.


#### Updating the changelog and package name

:::{important}
The changelog version string is complicated. It's _strongly recommended_ to consult the {ref}`rust-version-strings` article before making this change to ensure you understand the version string.
:::

First, update the {term}`changelog` at `debian/changelog`, manually setting the version number:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

dch -v <X.Y.Z>+dfsg-0ubuntu1
```

You must also update the versioned package name in the changelog, i.e., `rustc-<X.Y_old>` -> `rustc-<X.Y>`

Finally, within the changelog entry, you must declare the new Rust version you're packaging, including the Launchpad bug number.

Your new changelog entry should look similar to this:

```text
rustc-<X.Y> (<X.Y.Z>+dfsg-0ubuntu1) <release>; urgency=medium

  * New upstream version <X.Y.Z> (LP: #<lp_bug_number>)

 -- Jane Doe <example@example.com>  Thu, 01 Jan 1970 00:00:00 -0000
```

:::{important}
Make sure `<lp_bug_number>` matches the bug number you created earlier!
:::

(updating-rust-including-all-vendored-dependencies)=

#### Temporarily including all vendored dependencies

Later on in the upgrade process, unwanted {term}`vendored dependencies <vendored dependency>` are pruned from the upstream source. Right now, however, we don't know _which_ dependencies must be pruned, so we must temporarily include _all_ vendored dependencies.

_Temporarily_ modify `debian/copyright`, commenting out the line in `Files-Excluded`, which excludes the `vendor/` directory from the {term}`orig tarball`:

```diff
--- a/debian/copyright
+++ b/debian/copyright
@@ -10,7 +10,7 @@ Files-Excluded:
 # Pre-generated docs
  src/tools/rustfmt/docs
 # Exclusions on the vendor/ dir should be in Files-Excluded-vendor
- vendor
+# vendor
 # DOCX versions of TRPL book prepared for No Starch Press
  src/doc/book/nostarch/docx
 # Exclude submodules https://github.com/rust-lang/rust/tree/master/src/tools
```

:::{important}
Remember, this change shouldn't be committed to version control. It's just a temporary measure for the next step.
:::

This means that in the next step, _all_ vendored dependencies will be included in the tarball.


(updating-rust-getting-the-new-source-and-orig-tarball-with-uscan)=
#### Getting the new source and orig tarball with uscan

```{include} common/uscan.md

```

You are now free to restore `debian/copyright` to its original state, un-commenting the `vendor` line in `Files-Excluded`:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git restore debian/copyright
```

Since this particular tarball contains all vendored dependencies and will therefore be different from the final tarball, it should be renamed with an `~old` suffix, like so:

<!-- TODO(Ruan): Verify the brace-expansion trick works as written in a plain shell, and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

mv ../rustc-<X.Y>_<X.Y.Z>+dfsg{1,~old}.orig.tar.xz
```


(updating-rust-updating-the-source-code-in-your-repository)=
#### Updating the source code in your repository

`uscan` just downloads the new Rust source, yanks out the ignored files, and packs the orig tarball. Your actual Git repository hasn't changed at all yet. To do that, use `gbp` to import the new Rust source code into your existing repository.

:::{note}
At this point your _actual source code_ moves from `<X.Y.Z_old>` to `<X.Y.Z>`.
:::

We use the `experimental` branch to store the upstream releases. Normally, this would be where the Debian `experimental` branch is, but we can't use that because our Rust package is not downstream from Debian. Make sure you reset this branch beforehand, branching it off from your current Git branch:

<!-- TODO(Ruan): Run these and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git branch -D experimental
git branch experimental
```

Now, we're ready to invoke `gbp`:

<!-- TODO(Ruan): Run this and paste the real output (the gbp import-orig summary). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

gbp import-orig \
    --no-symlink-orig \
    --no-pristine-tar \
    --upstream-branch=experimental \
    --debian-branch=merge-<X.Y> \
    ../rustc-<X.Y>_<X.Y.Z>+dfsg~old.orig.tar.xz
```

Afterwards, you should now see two commits in your Git log stating that your upstream source has been updated.

To be able to return to this point just in case you make a mistake repacking the tarballs, create a branch here for safekeeping:

<!-- TODO(Ruan): Run these and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git branch import-old-<X.Y>
git push <lpuser> import-old-<X.Y>
```

(updating-rust-initial-patch-refresh)=

### Initial Patch Refresh

Now that the actual upstream source code has changed, many of the different patches in `debian/patches` won't apply cleanly. In this step, you must fix these patches.

#### Getting the next patch to refresh

To identify the next patch that fails to apply, try to push all the patches:

<!-- TODO(Ruan): Run this and paste the real output (the point where quilt stops on the failing patch). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

quilt push -a
```

`quilt` will then stop applying patches right before the patch that fails to apply. You can then force-apply this patch, displaying the conflicts in a Git-style merge conflict format:

<!-- TODO(Ruan): Run this and paste the real output (the list of failed patch components). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

quilt push -f --merge
```

The response you get from this command will list all of the patch components which failed to apply.

There are several common reasons why a patch fails to apply. These reasons are listed below.

#### Surrounding code changed

The easiest situation is that the surrounding code was changed.

In this case, you must simply verify that the changes don't impact the patch itself before re-applying it to this new context.

#### Patch implemented upstream

Sometimes, a patch has changes that were incorporated upstream.

In this case, you can drop the patch entirely by deleting the `.patch` file itself and removing it from `debian/patches/series`.

#### Vendored dependency changed

Whenever a vendored dependency gets updated, patches which apply to vendored dependencies won't be able to find their target files because the file paths have changed.

The easiest solution in this case is to manually edit the target file paths within the `.patch` file, then try to reapply the patch and solve any remaining conflicts from there.

#### Targeted code refactored

The most difficult case to deal with is when the code impacted by a patch is refactored or replaced entirely.

In this case, you must consult the upstream changes to figure out what replaced it, then act accordingly, modifying or dropping the patch if warranted.

Remember, your goal here is to preserve the _intent_ of the patch. If, for example, a patch disables certain tests which require an internet connection, and those tests get refactored completely, it's your responsibility to track down the tests which require an internet connection and disable them accordingly.


(updating-rust-pruning-unwanted-dependencies)=
### Pruning unwanted dependencies

As mentioned above, we don't want to include unnecessary dependencies, especially Windows-related crates like `windows-sys`. This pruning ensures adherence to free software principles, reduces the attack surface of the binary packages, and reduces the binary package size on the end user's hard drive.

Since we [included all vendored dependencies](updating-rust-including-all-vendored-dependencies) before [getting the upstream source](updating-rust-getting-the-new-source-and-orig-tarball-with-uscan), our `vendor` directory will contain _everything_. We must now remove the dependencies on things we don't need.


#### Generating the pruned vendor tarball component

In addition to the standard orig tarball containing all the upstream code, the Rust toolchain Ubuntu package also comes with an additional {term}`orig tarball` component called `vendor`. This tarball component contains _just_ the pruned vendored dependencies of the Rust toolchain.

[`cargo-vendor-filterer`](https://crates.io/crates/cargo-vendor-filterer/) is used to generate a pruned vendor directory. It's recommended to download the `rustup` snap, use `rustup` to download the toolchain matching your target version, then install `cargo-vendor-filterer` for that Rust installation:

<!-- TODO(Ruan): Run these and paste the real output. The `snap install` runs as root; the rest run as your user. -->
```{terminal}
:copy:
:dir: ~
:user: root
:host: ubuntu

snap install rustup
```

```{terminal}
:copy:
:dir: ~
:user: dev
:host: ubuntu

rustup install <X.Y.Z>
cargo +<X.Y.Z> install cargo-vendor-filterer
```

Make sure that `~/.cargo/bin` is in your `$PATH`, otherwise you won't be able to run `cargo-vendor-filterer`.


(updating-rust-vendor-tarball-rule)=
#### Vendor tarball rule

After that, call the `vendor-tarball` rule in `debian/rules`. This uses `cargo-vendor-filterer` to generate a vendor directory that _only_ contains the dependencies required by supported Ubuntu targets. It then repacks this directory into the `vendor` tarball component. Make sure you point it to your installed Rust toolchain via `RUST_BOOTSTRAP_DIR`:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

RUST_BOOTSTRAP_DIR=~/.rustup/toolchains/<X.Y.Z>-x86_64-unknown-linux-gnu \
    debian/rules vendor-tarball
```

You should now see a new tarball in the parent directory: `../rustc-<X.Y>_<X.Y.Z>+dfsg.orig-vendor.tar.xz`. In later steps, we use this to replace the existing `vendor/` directory.

Notice that `debian/rust-X.Y-src.install.in` has been updated — this is intentional. One binary package, `rust-<X.Y>-src`, installs certain vendored dependencies needed to build the Rust standard library from source. The `vendor-tarball` rule updates the dependency numbers, so `rust-<X.Y>-src` ships the proper files. Commit the changes to `debian/rust-X.Y-src.install.in` before proceeding.

All other changes to the repository may be safely restored.

### Removing Vendored C Libraries

Unlike C, Rust doesn't have a stable ABI, meaning that dependencies (generally) must be statically linked to the binary. An [excellent article](https://blogs.gentoo.org/mgorny/2021/02/19/the-modern-packagers-security-nightmare/) by a Gentoo maintainer goes more in depth regarding the conflicts between Linux packaging and static dependencies.

This is relevant because while we must vendor Rust dependencies, we _don't_ have to vendor the C libraries included within some vendored crates. This can be seen in the `Files-Excluded` field of `debian/copyright`:

```text
Files-Excluded:
 ...
# Embedded C libraries
 vendor/blake3-*/c
 vendor/curl-sys-*/curl
 vendor/libdbus-sys-*/vendor
 vendor/libgit2-sys-*/libgit2
 ...
```

Subdirectories _within_ vendored crates are being pruned from the orig tarball. They are replaced by the _system_ C libraries, thoughtfully provided in the Ubuntu archive. Considering the exclusion of `vendor/libgit2-sys-*/libgit2` above, we can consult `debian/control`:

```text
Build-Depends:
 ...
 libgit2-dev (>= 1.9.0~~),
 libgit2-dev (<< 1.10~~),
 ...
```

These two changes form the basis of removing vendored C dependencies.


#### Finding vendored C dependencies

Search for C source files within your newly-pruned `vendor` tarball:

<!-- TODO(Ruan): Run this and paste a short excerpt of the real output (a few matching .c paths). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

tar -tJf ../rustc-<X.Y>_<X.Y.Z>+dfsg.orig-vendor.tar.xz | grep '\.c$'
```

:::{note}
Don't to search your unpacked source directory right now because it contains some things we just pruned in {ref}`updating-rust-pruning-unwanted-dependencies`.
:::

Individual C files are likely fine. You're just looking for entire C libraries that have been bundled in with vendored crates.


#### Removing C dependencies from the vendored orig tarball

Naturally, the process of pruning a vendored C library varies from library to library. As an example, we will use a removal of the bundled `oniguruma` library from `rustc-1.86`, which caused some {lpbug}`build failures <2119556>` when it wasn't removed.

To do this, add the C library directory to `Files-Excluded-vendor` in `debian/copyright`:

```diff
--- a/debian/copyright
+++ b/debian/copyright
@@ -52,6 +52,7 @@ Files-Excluded-vendor:
  vendor/libsqlite3-sys-*/sqlcipher
  vendor/libz-sys-*/src/zlib*
  vendor/lzma-sys*/xz-*
+ vendor/onig_sys*/oniguruma
 # Embedded binary blobs
 # vendor/jsonpath_lib-*/docs
  vendor/mdbook-*/src/front-end/playground_editor
```

:::{caution}
Remember, this new exclusion should be under `Files-Excluded-vendor`, _not_ `Files-Excluded`! The primary tarball doesn't contain anything in the `vendor/` directory.
:::

After that, return to the previous step and {ref}`regenerate the vendored tarball component <updating-rust-vendor-tarball-rule>`. The `vendor-tarball` rule reads your new `debian/copyright` and generates a new vendor tarball without the C library source code you just excluded.

#### Adding the system library as a build dependency

We can't remove a C library needed by a vendored dependency without providing a proper equivalent of said library in its place. Instead, we can use the oniguruma Ubuntu package, {lpsrc}`libonig`. We do this by adding the package to `Build-Depends` in `d/control` AND `d/control.in`:

```diff
--- a/debian/control
+++ b/debian/control
@@ -37,6 +37,7 @@ Build-Depends:
  libgit2-dev (<< 1.10~~),
  libhttp-parser-dev,
  libsqlite3-dev,
+ libonig-dev,
 # test dependencies:
  binutils (>= 2.26) <!nocheck> | binutils-2.26 <!nocheck>,
  git <!nocheck>,
```

```diff
--- a/debian/control.in
+++ b/debian/control.in
@@ -37,6 +37,7 @@ Build-Depends:
  libgit2-dev (<< 1.10~~),
  libhttp-parser-dev,
  libsqlite3-dev,
+ libonig-dev,
 # test dependencies:
  binutils (>= 2.26) <!nocheck> | binutils-2.26 <!nocheck>,
  git <!nocheck>,
```

#### Making the vendored crate use the system library instead

In all likelihood, you'll need to adjust the vendored crate so it knows to use the system library instead of the bundled one. This can vary greatly, but it usually involves patching the crate's `Cargo.toml` or `build.rs`, so look in those places first.

In the case of `onig_sys`, we can simply patch it to use the system library by default:

```diff
--- a/vendor/onig_sys-69.8.1/build.rs
+++ b/vendor/onig_sys-69.8.1/build.rs
@@ -219,7 +219,7 @@

 pub fn main() {
     let link_type = link_type_override();
-    let require_pkg_config = env_var_bool("RUSTONIG_SYSTEM_LIBONIG").unwrap_or(false);
+    let require_pkg_config = env_var_bool("RUSTONIG_SYSTEM_LIBONIG").unwrap_or(true);

     if require_pkg_config || link_type == Some(LinkType::Dynamic) {
         let mut conf = Config::new();
```

### Updating the Source Tree Again

Now that you have a vendored tarball with all unwanted vendored crates and vendored C libraries removed, you are ready to update your source tree once more.

To recap, your parent directory should contain the following:

- `rustc-<X.Y>_<X.Y.Z>+dfsg~old.orig.tar.xz`: The original upstream source code tarball with an unpruned vendor directory.
- `rustc-<X.Y>_<X.Y.Z>+dfsg.orig-vendor.tar.xz`: The pruned vendor directory.

Now update the orig tarball and unpacked source tree to match your pruned files.


#### Updating the orig tarball

1. Double-check your `debian/copyright` to ensure that `vendor` is listed under `Files-Excluded` (but _NOT_ `Files-Excluded-vendor`).

2. Generate a new orig tarball without the `vendor` directory (because the vendor tarball component provides that directory):

   <!-- TODO(Ruan): Run this and paste a short excerpt of the real output. -->
   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   uscan --download-version <X.Y.Z> -v 2>&1 | tee <path_to_log_output>
   ```

3. This is the version you will be using for the final package upload. Therefore, rename it to the standard orig tarball format:

   <!-- TODO(Ruan): Verify the brace-expansion trick works as written, and paste the real output. -->
   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   mv ../rustc-<X.Y>_<X.Y.Z>+dfsg{1,}.orig.tar.xz
   ```


#### Source tree update

To keep the Git tree clean, rebase all your changes on top of the newly-pruned orig tarballs.

1. Make a backup just to be safe:

   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   git branch backup
   ```

2. Return to the previous Rust version and create a new branch to import the updated tarballs:

   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   git checkout merge-<X.Y_old>
   git checkout -b import-new-<X.Y>
   ```

3. The version string in `debian/changelog` must match the names of the generated tarballs. Consult `git log merge-<X.Y>` and cherry-pick the commit where you added the changelog entry for `<X.Y>`:

   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   git cherry-pick <commit_where_new_changelog_entry_was_added>
   ```

4. Recreate the `experimental` branch:

   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   git branch -D experimental
   git branch experimental
   ```

5. Merge our newly-pruned tarballs onto the previous Rust version's source cleanly. Note the added `component` argument pointing `gbp` to the vendor tarball component:

   <!-- TODO(Ruan): Run this and paste the real output (the gbp import-orig summary). -->
   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   gbp import-orig \
       --no-symlink-orig \
       --no-pristine-tar \
       --upstream-branch=experimental \
       --debian-branch=import-new-<X.Y> \
       --component=vendor \
       ../rustc-<X.Y>_<X.Y.Z>+dfsg.orig.tar.xz
   ```

6. Finally, switch back to your actual branch and rebase:

   <!-- TODO(Ruan): Run these and paste the real output. -->
   ```{terminal}
   :copy:
   :dir: ~/rustc/rustc
   :user: dev
   :host: ubuntu

   git checkout merge-<X.Y>
   git rebase -i import-new-<X.Y>
   ```

   When consulting the list of Git rebase commands, don't forget to drop the commit in which you imported the old version of the tarball. Example for `rustc-1.91`:

   ```text
   drop 0759faf6707 New upstream version 1.91.1+dfsg~old
   pick 85d8e6af63d Refresh d-0000-ignore-removed-submodules.patch
   pick f31152ca1b9 Refresh d-0010-cargo-remove-vendored-c-crates.patch
   [...]
   ```

   Consulting your `git log`, you should see the two new `gbp` commits immediately after the creation of the `<X.Y>` changelog entry.


#### Verifying your changes

To ensure that things were correctly pruned, look at the list of vendored Windows crates:

<!-- TODO(Ruan): Run this and paste the real output (a few crate names). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

ls -1 vendor | grep 'windows'
```

You should see a list of windows-related crates. This may seem counter-intuitive — shouldn't these crates have been pruned from the `vendor/` directory?

In actuality, these crates _have_ been pruned. `cargo-vendor-filterer` replaces pruned crates with _stubs_ – empty crates with the minimum `Cargo.toml` files required to satisfy `cargo` whilst building the compiler.

To verify that unwanted crates have been pruned properly, spot-check a few of the Windows crates inside `vendor/`. They should have an empty `lib.rs` and have a structure like this:

<!-- TODO(Ruan): Run this against a real pruned crate and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

tree vendor/windows_x86_64_msvc-0.53.0

vendor/windows_x86_64_msvc-0.53.0
├── Cargo.toml
└── src
    └── lib.rs

2 directories, 2 files
```


### Updating Versioned Package References in Control Files

Certain {term}`control files <control file>`, such as `debian/control` and `debian/source/lintian-overrides`, list versioned package names. These files must be updated to match the new version numbers.

`update-version`, in `debian/rules`, updates all relevant control files automatically. In order to run it, it must be given an up-to-date Rust toolchain via `RUST_BOOTSTRAP_DIR`:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

RUST_BOOTSTRAP_DIR=~/.rustup/toolchains/<X.Y.Z>-x86_64-unknown-linux-gnu \
    debian/rules update-version
```

After running the script, consult `git diff` and verify that, in `debian/control`, the two `Build-Depends` options for a bootstrapping compiler are `rustc-<X.Y_old>` and `rustc-<X.Y>`.

After checking that the changes are correct, commit these changes and continue.

### After-Repack Patch Refreshes

Some of the patches will no longer apply now that more files have been removed. You must refresh all the patches so they once again apply cleanly onto the newly-pruned source.

In general, follow the same protocol as the {ref}`initial patch refresh <updating-rust-initial-patch-refresh>`. The most common change is dropping patches of pruned vendored files.

### Updating XS-Vendored-Sources-Rust

Inside of `debian/control`, there's a special field called `XS-Vendored-Sources-Rust` which must be updated. It lists all the vendored crate dependencies, along with their version numbers, on a single line.

The {lpsrc}`dh-cargo` package contains a script for automatically generating this line. Push all your patches, then run the script:

<!-- TODO(Ruan): Run these and paste the real output (especially the generated XS-Vendored-Sources-Rust line — a truncated version is fine). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

quilt push -a
CARGO_VENDOR_DIR=vendor/ /usr/share/cargo/bin/dh-cargo-vendored-sources
```

Replace the existing `XS-Vendored-Sources-Rust` field in `debian/control` with this new expected value.

:::{attention}
Make sure there's still an empty line after the end of the field! Mistakenly dropping the empty line results in a build failure right at the end of the test build.
:::

This is another opportunity to verify that you pruned unwanted crates properly. You shouldn't see any of the pruned Windows crates in the new `XS-Vendored-Sources-Rust` field.

:::{note}
If you're running a pre-versioned Rust Ubuntu release, there's a chance the `cargo` installation required by `dh-cargo` is too old. In this case, don't use `dh-cargo`—instead, manually download [`dh-cargo-vendored-sources`](https://git.launchpad.net/ubuntu/+source/dh-cargo/tree/dh-cargo-vendored-sources) (it's a Perl script) and use it _without_ deb-based installations of Rust, which ensures that the Snap version of `rustup` is used instead.
:::


### Updating vendored copyright overrides

`debian/copyright` contains copyright stanzas for all the vendored dependencies of `rustc`. However, the crate stubs are "red herrings" for the purposes of `debian/copyright`. They're just empty crates; they don't contain any copyrighted code.

To prevent packaging tools from complaining that the stubbed crates are missing copyright stanzas, run `debian/add-vendored-copyright-overrides` to automatically update `debian/source/lintian-overrides`:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

debian/add-vendored-copyright-overrides
```


(updating-rust-updating-debian-copyright)=
### Updating debian/copyright

All the new `vendor` files must be added to `debian/copyright`. In the following steps, all the missing copyright stanzas will be generated.


#### Generate the Lintian report

{ref}`Clean up previous build artifacts <updating-rust-clean-build>`, build the source package using {manpage}`dpkg-buildpackage(1)`, then run Lintian, redirecting the output to somewhere convenient:

(updating-rust-lintian-command)=
##### Run the Lintian command

<!-- TODO(Ruan): Run these and paste the real output (or a representative excerpt). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

dpkg-buildpackage -S -I -i -nc -d -sa
lintian -i -I -E --pedantic | tee <lintian_results_path>
```


#### Clean up lintian-overrides

Some of the crate stubs are covered by `debian/copyright` stanzas because of glob matching. For example, if `vendor/foo-1.0.2` was included and `vendor/foo-1.0.3` was stubbed, then a `debian/copyright` stanza matching `vendor/foo-*` covers both. In this case, the autogenerated Lintian override for `vendor/foo-1.0.3` triggers a Lintian warning for being mismatched.

Get a list of these unnecessary overrides:

<!-- TODO(Ruan): Run this and paste a few lines of the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

grep 'mismatched-override file-without-copyright-information' <lintian_results_path>
```

All of these overrides can be removed from `debian/source/lintian-overrides`. After removing the overrides, clean up old build artifacts, rebuild the source package, and re-run Lintian, like you did in the {ref}`updating-rust-lintian-command` step.


#### Get missing copyright stanzas

Getting the missing copyright stanzas is tedious. The `debian/lintian-to-copyright.sh` script automates it.

Pipe the output from your call to Lintian to the script:

<!-- TODO(Ruan): Run this and paste a short excerpt of the real output (a generated copyright stanza). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

cat <lintian_results_path> | debian/lintian-to-copyright.sh
```

You may need to fill in some fields manually. To find the start date of a GitHub repo, use the GitHub API. For example:

<!-- TODO(Ruan): Run this with a real owner/repo and paste the real output. -->
```{terminal}
:copy:
:dir: ~
:user: dev
:host: ubuntu

curl -s https://api.github.com/repos/<owner>/<repo> | jq '.created_at'
```

Keep things clean by adding the new `d/copyright` stanzas alphabetically. It makes things a lot easier in the long run.

```{include} common/local-build.md

```


## Common update build issues

### Unresolved import

When building the compiler, you may see an error like the following:

```text
error[E0432]: unresolved import `foo::Bar`
  --> /<<PKGBUILDDIR>>/vendor/baz-1.0.4/src/quux.rs:16:5
   |
16 | use foo::Bar;
   |     ^^^^^^^^ no `Bar` in the root
```

This most commonly happens when there are two different versions of the same vendored crate, and the newer version gets stubbed; e.g.:

- `vendor/foo-1.0.20` (STUB)
- `vendor/foo-1.0.19` (NOT A STUB)

In this case, create (or modify) `debian/patches/ubuntu/ubuntu-pin-dep-ver.patch`, add the `Cargo.toml` of the offending file's crate (in this case `vendor/baz-1.0.4/Cargo.toml`) to the patch, and pin the version to the older one:

```diff
--- a/vendor/baz-1.0.4/Cargo.toml
+++ b/vendor/baz-1.0.4/Cargo.toml
@@ -136,3 +136,3 @@
 [dependencies.foo]
-version = "1.0.17"
+version = "= 1.0.19"
```


(updating-rust-lintian-checks)=

```{include} common/lintian-checks.md

```

```{include} common/ppa-build.md

```

(updating-rust-autopkgtests)=

### autopkgtests

:::{seealso}
[Ubuntu Maintainers' Handbook - Running Package Tests](https://github.com/canonical/ubuntu-maintainers-handbook/blob/main/PackageTests.md)

[Ubuntu Wiki - autopkgtests](https://wiki.ubuntu.com/ProposedMigration#autopkgtests)
:::

The comprehensive suite of tests included with the Rust toolchain source code is run every time the package is built. _These_ tests, however, only check to see how the package _itself_ functions — _not_ how the package interacts with other packages in a real Ubuntu system.

{term}`autopkgtests <autopkgtest>` fill this role. autopkgtests are tests for the _installed package_. For a package to {term}`migrate <proposed migration>` from the `-proposed` {term}`pocket` to the `-release` pocket, all autopkgtests must pass.

Currently, the Rust toolchain package has two autopkgtests:

1. Use _the installed Rust toolchain_ (i.e. this package) to build the current Rust compiler from scratch
1. Use [`cargo`](https://doc.rust-lang.org/cargo/) to build, test, and run a ["Hello, World!"](https://en.wikipedia.org/wiki/%22Hello,_World!%22_program) binary crate with a `1 + 1 = 2` unit test and external [`anyhow`](https://docs.rs/anyhow/latest/anyhow/) dependency

Naturally, the first test requires a considerable amount of time and resources. In fact, you'll likely need to request more resources for the test runner.

#### Checking autopkgtest resource usage locally

We must experimentally verify that the default resources allocated to the autopkgtest test bed are insufficient. By default, autopkgtests are run using limited resources, but select packages can be added to the [`big_packages`](https://git.launchpad.net/~ubuntu-release/autopkgtest-cloud/+git/autopkgtest-package-configs/tree/big_packages) list to be granted more resources. This can be done locally using {manpage}`autopkgtest(1)` and {manpage}`qemu-system-x86_64(1)`.

(updating-rust-creating-local-test-beds)=

#### Creating local test beds

If this is your first time running Rust autopkgtests locally, you must create two local test beds.

There are multiple [OpenStack flavors](https://wiki.ubuntu.com/ProposedMigration#autopkgtests) used to run autopkgtests. Compare the default `m1.small` unit resources with the `m1.large` unit resources:

| Unit       | RAM Size (MB) | CPU Cores | Disk Size (GB) |
| ---------- | ------------- | --------- | -------------- |
| `m1.small` | 4096          | 2         | 20             |
| `m1.large` | 8192          | 4         | 100            |

Packages in the `big_packages` list use `m1.large`. Therefore, we'll make one testbed modelled after `m1.small` and another modelled after `m1.large` and use them to determine whether or not we must add this Rust package to `big_packages`.

In a convenient place, e.g. `~/test_beds`, create the default test bed using {manpage}`autopkgtest-buildvm-ubuntu-cloud(1)` and rename it accordingly:

<!-- TODO(Ruan): Run these from a real ~/test_beds and paste the real output. Verify the :dir: matches where you actually keep the test beds. -->
```{terminal}
:copy:
:dir: ~/test_beds
:user: dev
:host: ubuntu

autopkgtest-buildvm-ubuntu-cloud -v -r <release>
mv autopkgtest-<release>-<arch>.img autopkgtest-<release>-<arch>-default.img
```

Then, in the same place, create a `big_packages` test bed:

```{terminal}
:copy:
:dir: ~/test_beds
:user: dev
:host: ubuntu

autopkgtest-buildvm-ubuntu-cloud -s 100G --ram-size=8192 --cpus=4 -v -r <release>
mv autopkgtest-<release>-<arch>.img autopkgtest-<release>-<arch>-big.img
```

#### Verifying the necessity of big_packages

First, run the autopkgtests locally using the default test bed to check if the default OpenStack flavor resources are sufficient for this build:

:::{note}
The `--log-file` option is picky. It doesn't do bash path expansions and the log file needs to exist already.
:::

<!-- TODO(Ruan): Run this and paste the real output (a short excerpt, e.g. the final pass/fail summary). The :dir: is where the log file path is relative to — verify it. -->
```{terminal}
:copy:
:dir: ~/test_beds
:user: dev
:host: ubuntu

autopkgtest rustc-<X.Y> \
    --apt-upgrade \
    --shell-fail \
    --add-apt-source=ppa:<lpuser>/rustc-<X.Y>-merge \
    --log-file=<path/to/log/file> \
    -- \
    qemu \
    --ram-size=4096 \
    --cpus=2 \
    <path/to/test/bed/autopkgtest-<series>-<arch>-default.img
```

If the autopkgtests pass, then you are ready to [run the autopkgtests for real](updating-rust-running-the-actual-ppa-autopkgtests). No further action is necessary. Otherwise, consult the log for something like the following:

```text
Did not run successfully: signal: 9 (SIGKILL)
rustc exited with signal: 9 (SIGKILL)
```

If you see this, then the default autopkgtest resources are insufficient. To verify that adding your package to `big_packages` will fix the problem, you must now try the autopkgtests again using the big testbed you [set up earlier](updating-rust-creating-local-test-beds):

```{terminal}
:copy:
:dir: ~/test_beds
:user: dev
:host: ubuntu

autopkgtest rustc-<X.Y> \
    --apt-upgrade \
    --shell-fail \
    --add-apt-source=ppa:<lpuser>/rustc-<X.Y>-merge \
    --log-file=<path/to/log/file> \
    -- \
    qemu \
    --ram-size=8192 \
    --cpus=4 \
    <path/to/test/bed/autopkgtest-<series>-<arch>-big.img
```

If _these_ autopkgtests pass, then you have successfully proven that the default autopkgtest runner will not have enough resources.

#### Getting more resources for the autopkgtests

We need to make sure that when the autopkgtests are run for real, they're run on the larger test bed profile.

To do this, create a merge proposal in the [`autopkgtest-package-configs` repo](https://code.launchpad.net/~ubuntu-release/autopkgtest-cloud/+git/autopkgtest-package-configs) adding the new Rust version to the list of `big_packages`, which are granted the 100GB disk space, 8192MiB of memory, and 4 vCPUs we used earlier.

Launchpad may autofill the incorrect default branch. Make sure you double-check the target repository into which you're merging — you want to merge into `autopkgtest-package-configs`, NOT `autopkgtest-cloud`.

The change itself is trivial:

```diff
--- a/big_packages
+++ b/big_packages
@@ -174,6 +174,7 @@ rsass
 ruby-minitest
 ruby-parallel
 rustc
+rustc-<X.Y>
 rust-ahash
 rust-axum/ppc64el
 rust-cargo-c/ppc64el
```

For an example on how to format this merge proposal, you can see a real-life proposal [here](https://code.launchpad.net/~maxgmr/autopkgtest-cloud/+git/autopkgtest-package-configs/+merge/489449).

(updating-rust-running-the-actual-ppa-autopkgtests)=

#### Running the actual PPA autopkgtests

```{include} common/running-autopkgtests.md

```

### Uploading the Package

You're nearly ready to request sponsorship. First, it's your duty to make your sponsor's job _as easy as possible_.

(updating-rust-obtaining-the-right-info)=

#### Obtaining the right info

```{include} common/obtaining-upload-info.md

```

#### The i386 allowlist

We must ask an {term}`Archive Admin` to add the new `rustc-<X.Y>` package to the i386 allowlist so it can be added to the [new upload queue](https://launchpad.net/ubuntu/devel/+queue).

Usually, the easiest and fastest thing way of doing this is just messaging an Archive Admin directly, politely asking them to add `rustc-<X.Y>` to the i386 allowlist and providing them a link to the [bug report](updating-rust-creating-a-bug-report).

#### Requesting a review

Once your comment is ready, subscribe `ubuntu-sponsors` to your bug to make it visible for sponsorship and upload.

After that, go to the [bug report you originally opened](updating-rust-creating-a-bug-report) and add a comment providing [all the necessary info](updating-rust-obtaining-the-right-info) you compiled earlier.

An example of such a comment can be found at the `rustc-1.87` bug report [here](https://bugs.launchpad.net/ubuntu/+source/rustc-1.87/+bug/2118790/comments/1).

:::{note}
You will likely have difficulties finding a sponsor just by subscribing `ubuntu-sponsors`. You're uploading a new package and it's large and complicated. To get a timely sponsorship, it's better to reach out to the Foundations or Toolchains teams and personally request sponsorship that way.
:::

### Toolchain Availability Page

```{include} common/toolchain-availability.md

```
