(how-to-backport-rust)=
# How to backport Rust

This guide details the process of {term}`backporting <backport>` an existing version of the Rust toolchain to older {term}`releases <ubuntu release>` of Ubuntu.

- To see the process of creating a _new_ versioned `rustc` package, consult the {ref}`how-to-update-rust` guide instead.
- To see the process of fixing an existing Rust package, consult the {ref}`how-to-patch-rust` guide instead.

## Background

Every once in a while, old {term}`Ubuntu releases <ubuntu release>` will need newer versions of `rustc`. {lpbug}`2100492` is a typical example — Firefox and Chromium started requiring Rust 1.82 to build, so every release going back to Focal needed the versioned `rustc-1.82` package in the archive.

The process of adding a new package to an old Ubuntu release is called a {term}`backport`. Backports don't come with the same security guarantees as regular packages and must be manually enabled for a given machine.

Backporting Rust is tricky because every `rustc` package we create is designed to work with a specific version of the {term}`archive`. It expects a particular version of LLVM, a particular version of CMake, a particular version of `debhelper`, etc... The challenge of backporting stems from trying to get the Rust package to work with an entirely different archive from the one it was built around.


## Proper order of a backport

To backport `rustc`, we take a currently-working version and make it build on previous releases of Ubuntu. _However_, in order for a given `rustc` package to build, we _also_ need the previous _Rust_ version for that particular Ubuntu release.


(rust-example-backport)=
### Example backport

This concept is better illustrated by an example. Let's say you need to backport `rustc-1.86` to Jammy Jellyfish. In this example, here's the newest `rustc` version supported by every supported Ubuntu release:

| Ubuntu release   | Supported `rustc` version |
| ---------------- | ------------------------- |
| Jammy            | `rustc-1.83`              |
| Noble            | `rustc-1.83`              |
| Plucky           | `rustc-1.85`              |
| Questing (devel) | `rustc-1.86`              |


#### Going back in time, one step at a time

It's _strongly discouraged_ to backport the Questing version of `rustc-1.86` directly to Jammy. Since Plucky and Noble are just snapshots along the way from Jammy to Questing, you're not actually reducing the amount of work by jumping straight to Jammy. Additionally, Plucky and Noble may need `rustc-1.86` as well at some point.

Because of this, we're going to go "back in time" one step at a time: Questing -> Plucky, Plucky -> Noble, Noble -> Jammy. Doing it this way gives more immediate feedback and provides "checkpoints" along the way; if you have issues at, say, the "Noble -> Jammy" step, you _know_ that Noble works fine, so the issue stems from something Jammy-specific.


#### Bootstrapping toolchain needed

Remember, in order to build the Rust compiler, you need the _previous Rust version's compiler_ to bootstrap it. Jammy only has `rustc-1.83` in this example. This means that we _also_ can't jump directly to `rustc-1.86` on Jammy; we have to backport `rustc-1.84` and `rustc-1.85` to Jammy as well.


#### Putting it all together

Now we know _what_ we have to do, and the _order_ to do it in. To backport `rustc-1.86` to Jammy, we must perform the following backports in the given order:

1. `rustc-1.84`
   1. Backport `rustc-1.84` from Plucky to Noble
   1. Backport `rustc-1.84` from Noble to Jammy
1. `rustc-1.85`
   1. Backport `rustc-1.85` from Plucky to Noble
   1. Backport `rustc-1.85` from Noble to Jammy
1. `rustc-1.86`
   1. Backport `rustc-1.86` from Questing to Plucky
   1. Backport `rustc-1.86` from Plucky to Noble
   1. Backport `rustc-1.86` from Noble to Jammy

By doing things this way, you'll discover that the most common problems pop up again and again, and you'll eventually already know how to fix most of them in advance.

:::{admonition} What if no bootstrapping compiler is available?
So far we have assumed that there is _some_ previous version of the Rust compiler available in the target Ubuntu release. However, the chain of bootstrapping compilers has to have some starting point. This also comes up if a new architecture is introduced to Ubuntu, where no previously packaged Rust toolchain would be able to run on the new architecture. A way to handle this is discussed below in {ref}`Using an upstream stage0 bootstrap toolchain <rust-stage0-bootstrap>`.
:::

## Reference

From now on, `<X.Y>` and `<X.Y.Z>` refer to the Rust version number you're backporting.

`<X.Y_old>` and `<X.Y.Z_old>` refer to the Rust version number before the version you're backporting.

`<release>` refers to the Ubuntu release you're backporting _to_, while `<source_release>` refers to the Ubuntu release you're backporting _from_.

`<release_number>` is the version number of the Ubuntu release you're backporting to.

For example, if you were backporting `rustc-1.82` to Jammy...

- `<X.Y>` = 1.82
- `<X.Y.Z>` = 1.82.0
- `<X.Y_old>` = 1.81
- `<X.Y.Z_old>` = 1.81.0
- `<release>` = Jammy
- `<source_release>` = Noble
- `<release_number>` = 22.04

`<lpuser>` refers to your Launchpad username.

`<lp_bug_number>` refers to the bug number on Launchpad requesting this backport (if applicable).

```{include} common/local-repo-setup.md

```


## Backport process

The baseline backport process is simple, but there are many different things that can cause a backport to fail to build. The majority of these docs is taken up by the {ref}`rust-common-backporting-changes` section, which details things you often have to do in order to get the backport to build properly.

### Launchpad bug report

In some cases, a backport is requested for a specific reason, e.g., a Rust-based application in an old Ubuntu release has an SRU that needs a newer toolchain to build. In this case, create a Launchpad bug if one does not already exist (see a good example bug: {lpbug}`rustc 1.82 required by firefox 137 and chromium 138 <2100492>`).

The Launchpad bug helps to keep track of backport progress and status, which is essential if the backport is to be uploaded to the Ubuntu Archive. If you need to go back multiple Ubuntu releases, target the bug to _all_ series along the way as well, so each of the intermediate backports can be monitored.

In other cases, backports are prepared proactively in case they may be needed in the future. In this case, a Launchpad bug does not need to be created for the backport. Even if a given backport is not needed in the Ubuntu Archive, it will likely still be needed to bootstrap later Rust versions. We upload all backports to the ["Rust Toolchain" Staging PPA](https://launchpad.net/~rust-toolchain/+archive/ubuntu/staging/). A backport that successfully builds in this PPA and passes its {term}`autopkgtest` suite may later be copied into the Ubuntu Archive as needed.
  
### Setup

Make sure you're on the `<X.Y>` branch of `<source_release>`, i.e. the version of Rust you want to backport on the Ubuntu release _newer_ than your target:

```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git checkout <source_release>-<X.Y>
```

Then, create your own branch:

```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git checkout -b <release>-<X.Y>
```

Example — backporting `rustc-1.85` to Jammy:

```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git checkout noble-1.85
git checkout -b jammy-1.85
```


### Changelog version

The first thing we should do on our new branch is create a new changelog entry. Before we change anything, however, it's important to understand the meaning of every component of the version number. Ensure you read and understand the {ref}`rust-version-strings` article before proceeding.

To begin, run the command `dch`:

<!-- TODO(Ruan): Run this and paste the real output (the fresh changelog entry that opens in the editor). -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

dch
```

This adds a new entry to the changelog and opens an editor allowing you to modify it:

- Change `UNRELEASED` to the Ubuntu series you are backporting to, using its short name, e.g. `jammy`. 
- Update the version string to reference the series you are backporting to, using its numeric value, e.g. `22.04`, and reset any revision number after the existing series numbers. Note that the series number occurs twice in backport version strings: once in the orig tarball part and once in the Ubuntu component, both of which need to be updated.

**Examples:**

| Existing release | Backport | `<existing_version_number>` | New version number |
| --- | --- | --- | --- |
| 1.93 Devel | 1.93 Noble | `1.93.0+dfsg-0ubuntu1` | `1.93.0+dfsg~24.04-0ubuntu1~24.04.1` |
| 1.89 Noble | 1.89 Jammy | `1.89.0+dfsg2~24.04.1-0ubuntu3~24.04.2` | `1.89.0+dfsg2~22.04-0ubuntu3~22.04.1` |

Make the initial changelog entry description something like this:

```text
  * Backport to <release> (LP: <lp_bug_number>)
```

The part with the Launchpad bug number is optional but should be included if an applicable bug exists.


(rust-generating-the-orig-tarball)=
### Generating the orig tarball

```{include} common/uscan.md

```


### Generating the orig-vendor tarball

```{include} common/orig-vendor.md

```


(rust-rolling-back-the-rva23-target)=
### Rolling back the RVA23 target

As of 25.10, Ubuntu has made the RISC-V RVA23 profile mandatory. Therefore, starting with [`rustc-1.92`](https://launchpad.net/ubuntu/+source/rustc-1.92), the Rust platform for `riscv64` targets on Ubuntu is [`riscv64a23-unknown-linux-gnu`](https://doc.rust-lang.org/beta/rustc/platform-support/riscv64a23-unknown-linux-gnu.html) instead of [`riscv64gc-unknown-linux-gnu`](https://doc.rust-lang.org/beta/rustc/platform-support/riscv64gc-unknown-linux-gnu.html).

Any Ubuntu releases before 25.10 don't require RVA23, meaning that any Rust code built with the RVA23 target on those releases wouldn't run on pre-RVA23 machines.

Because of this, every time you backport a new toolchain to *any release older than 25.10*, you must verify that `debian/architecture.mk` uses `riscv64gc`, not `riscv64a23`.

Luckily, the change itself is simple — change the Rust platform architecture in `debian/architecture.mk` from `riscv64a23` to `riscv64gc`:

```diff
--- a/debian/architecture.mk
+++ b/debian/architecture.mk
@@ -3,7 +3,7 @@
 include /usr/share/dpkg/architecture.mk

 rust_cpu = $(subst i586,i686,\
-$(if $(findstring -riscv64-,-$(2)-),$(subst riscv64,riscv64a23,$(1)),\
+$(if $(findstring -riscv64-,-$(2)-),$(subst riscv64,riscv64gc,$(1)),\
 $(if $(findstring -armhf-,-$(2)-),$(subst arm,armv7,$(1)),\
 $(if $(findstring -armel-,-$(2)-),$(subst arm,armv5te,$(1)),\
 $(1)))))
```


```{include} common/local-build.md

```

(rust-disabling-autopkgtest-self-build-test)=
### Disabling autopkgtest self-build test

The `rustc` autopkgtest suite includes a test that runs the package build process using the just-packaged Rust compiler. The purpose of this test is to ensure that the new Rust toolchain can successfully build itself, so that it will be usable to bootstrap future Rust versions. However, this test is resource-intensive and may strain the `autopkgtest` infrastructure, resulting in a high likelihood of timeouts, particularly in the case of backports that vendor LLVM. Therefore, it is recommended to disable it by removing the relevant lines from `debian/tests/control`:

```diff
--- a/debian/tests/control
+++ b/debian/tests/control
@@ -1,7 +1,3 @@
-Test-Command: ./debian/rules build RUST_TEST_SELFBUILD=1
-Depends: @, @builddeps@
-Restrictions: rw-build-tree, allow-stderr
```

If you have read the {ref}`Rust patching guide <how-to-patch-rust>` you may
remember {ref}`instructions<disable-rust-selfbuild-autopkgtest>` to reference a
bug when disabling the test. While you may do this if you wish, it is
unnecessary when backporting because you are uploading a brand-new package to
your target series—there is no regression.

Even in the absence of this test, the build process already includes a self-build step as part of the [Rust compiler bootstrapping process](https://rustc-dev-guide.rust-lang.org/building/bootstrapping/what-bootstrapping-does.html): the previous Rust compiler is used to build a "stage1" new Rust compiler, which is then used to build the "stage2" compiler that is being packaged. For backports this is generally sufficient. The ability of the new packaged toolchain to build the next Rust version can be verified directly when the next Rust version is backported. If this verification is needed immediately, and the next Rust version is not yet available, it can be done with a {ref}`Launchpad self-build <launchpad-self-build-optional>`.

(rust-ppa-build)=

```{include} common/ppa-build.md

```


### Uploading the backport to the staging PPA

Once your backport builds successfully in an individual PPA, bump the `<release_number>` to its proper number (dropping any `~ppa<N>` suffix) and upload to the [staging PPA](https://launchpad.net/~rust-toolchain/+archive/ubuntu/staging/).

To bump the release number, you can create a new changelog entry with `dch`. However, if you have previously created an entry for this backport, `dch -r` is preferable since it edits the latest entry instead of inserting a new one, and also updates the latest entry metadata.

Each backport changelog entry is expected to list out the specific changes that were made to get the backport to build, so make sure to include these in the changelog entry description. An example of a good changelog entry for the `rustc-1.90` backport to Noble is as follows:

```none
rustc-1.90 (1.90.0+dfsg~24.04-0ubuntu0.24.04.1) noble; urgency=medium

  * Backport Rust 1.90 to Noble Numbat
    - Downgrade libgit2 to 1.7.2
    - Replace system LLVM dependencies with vendored version
    - Vendor dh-cargo-vendored-sources to use specific cargo version

 -- Brent Kerby <brent.kerby@canonical.com>  Fri, 05 Dec 2025 13:12:38 -0700
```

After the changelog entry is updated, build the source package with:

```none
$ dpkg-buildpackage -S -I -i -nc -d -sa
```

Then upload the source package to the staging PPA with:

<!-- TODO(Ruan): Run this and paste the real output. Verify the :dir: — it depends on where the .changes file lands relative to where you run dput. -->
```{terminal}
:copy:
:dir: ~/rustc
:user: dev
:host: ubuntu

dput ppa:rust-toolchain/staging <path_to_source_changes>
```

Here, `<path_to_source_changes>` is the path to the generated `.changes` file from the source build step, normally located in the parent directory of the source directory.

:::{admonition} Skipping personal PPA upload
It is also possible to upload directly to the staging PPA without first uploading to a personal PPA, in which case the proper version number can also be used from the beginning (skipping the step of uploading with a `~ppa<N>` suffix). This can save time by avoiding the need to rebuild the package a second time. The main drawback is that if the build fails, that version number is now "used up" in the staging PPA, so it would be required to bump the version number before uploading again.

This can lead to gaps in the version numbers that are uploaded to the Archive. For backports, this is considered acceptable and can be a worthwhile trade-off to avoid wasting time and resources on duplicate builds (particularly while `riscv64` is running using emulation, which makes builds take a very long time). It is only required that the version numbers increase monotonically, not that they be sequential.
:::


### Autopkgtests

After the package builds successfully in the staging PPA, the next step is to ensure that it passes all of its `autopkgtest` tests (with the exception of the self-build test, which is disabled). This is an essential step before requesting upload to the Archive, as it gives confidence that the backport is functioning properly. If the backport fails any `autopkgtest` tests, then these must be fixed before proceeding with the upload request.

To trigger `autopkgtest` tests, run the following command:

<!-- TODO(Ruan): Run this and paste the real output (the series of autopkgtest URLs). -->
```{terminal}
:copy:
:dir: ~
:user: dev
:host: ubuntu

ppa tests ppa:rust-toolchain/staging -p rustc-<X.Y> --release <release> --show-url
```

For example, for `rustc-1.89` on Noble, the command would be:

```{terminal}
:copy:
:dir: ~
:user: dev
:host: ubuntu

ppa tests ppa:rust-toolchain/staging -p rustc-1.89 --release noble --show-url
```

This command outputs a series of URLs that can be used to trigger an `autopkgtest` run for each architecture. The tests run remotely on the `autopkgtest` infrastructure. Monitor the progress and results of these tests by running the same command again after a few minutes. If any tests fail, the output includes a link to the logs for troubleshooting the failures. See {ref}`how-to-run-package-tests` for more details and options on how to run `autopkgtest` tests; for example, it is possible to run tests locally, which can be helpful when developing a new test or investigating a failure.

(launchpad-self-build-optional)=
### Launchpad self-build (optional)

If you need to perform a self-build on Launchpad, set up a new PPA and upload the package there after modifying the {file}`debian/control` file to depend exclusively on the same version of the Rust toolchain (rather than the previous version). For example, if testing whether the newly packaged {pkg}`rustc-1.91` can build itself, `Build-Depends` can be modified as follows:

```diff
@@ -15,8 +15,8 @@ Build-Depends:
  dh-cargo (>= 28ubuntu1~),
  dpkg-dev (>= 1.17.14),
  python3:native,
- cargo-1.90 | cargo-1.91 <!pkg.rustc.dlstage0>,
- rustc-1.90 | rustc-1.91 <!pkg.rustc.dlstage0>,
+ cargo-1.91 <!pkg.rustc.dlstage0>,
+ rustc-1.91 <!pkg.rustc.dlstage0>,
```

This assumes that {pkg}`rustc-1.91` has already built successfully in the Staging PPA, and that the new PPA has been set up to include dependencies on the Staging PPA. Compared to running the self-build test on the `autopkgtest` infrastructure, the Launchpad builders have more resources available, making them less likely to time out or run out of memory.

### Uploading the backport to the Archive (optional)

After the backport successfully builds in the staging PPA and has passed `autopkgtests`, then you may reach out to the Security team to request upload. This step is only needed if there is a specific reason that the backport is needed in the Archive; otherwise, it is sufficient to have the backport available in the staging PPA for bootstrapping future Rust versions.

When reaching out to the Security team, make sure to include the following in your request:

- A link to the bug report
- A link to the staging PPA
- The package name and version number

You can monitor upload progress in the [Security Proposed PPA](https://launchpad.net/~ubuntu-security-proposed/+archive/ubuntu/ppa/+packages?field.name_filter=rustc&field.status_filter=&field.series_filter=), if the Security team decides to upload the package there (e.g. in case any changes are needed as part of the sponsorship process). Alternatively, the Security team might copy the package directly to the Ubuntu Archive, in which case it becomes visible on the Launchpad page for the package.

(rust-common-backporting-changes)=
## Common backporting changes

While every backport is different, there are several procedures that must occur somewhat regularly. This section is an independent collection of such procedures that should be added to as necessary.


(rust-vendoring-llvm)=
### Vendoring LLVM

By default, `rustc` uses the distro's packaged LLVM instead of the vendored LLVM bundled in with the upstream Rust source.

However, if you see a message regarding `libclang-rt-*-dev`, `libclang-common-*-dev`, etc. not being installable, then the LLVM version in this Ubuntu release's archive is likely too old.


#### Verifying an outdated LLVM

Consult the Launchpad page for the relevant LLVM release to see if the right version is available. Example: {lpsrc}`llvm-toolchain-19` isn't available for Jammy. If the Rust version you're backporting uses LLVM 19 or newer, then in order to backport it to Jammy, you'll need to vendor.

If you're unsure whether or not the "broken package" described in the failing buildlog is part of LLVM, check to see which source package it belongs to:

<!-- TODO(Ruan): Run this with a real offending package and paste the real output. -->
```{terminal}
:copy:
:dir: ~
:user: dev
:host: ubuntu

dpkg -s <offending_package> | grep Source
```


#### Re-including the upstream LLVM source

Since the Ubuntu Rust package doesn't typically need the vendored LLVM, we yank it out of the tarball. You need to _re-include_ the vendored LLVM source next time we generate the tarball. To prepare for this, remove `src/llvm-project` from `Files-Excluded` in `debian/copyright`:

```diff
@@ -4,7 +4,6 @@ Source: https://www.rust-lang.org
 Files-Excluded:
  .gitmodules
  *.min.js
- src/llvm-project
 # Pre-generated docs
  src/tools/rustfmt/docs
 # Fonts already in Debian, covered by d-0003-mdbook-strip-embedded-libs.patch
```

#### Modifying `debian/control`

First, you'll need to remove the relevant packages from `Build-Depends` in `debian/control`:

```diff
@@ -17,11 +17,7 @@ Build-Depends:
  python3:native,
  cargo-<X.Y_old> | cargo-<X.Y> <!pkg.rustc.dlstage0>,
  rustc-<X.Y_old> | rustc-<X.Y> <!pkg.rustc.dlstage0>,
- llvm-*-dev:native,
- llvm-*-tools:native,
- libclang-rt-*-dev (>= *),
- libclang-common-*-dev (>= *),
- cmake (>= *) | cmake3,
+ cmake (>= *) | cmake3 (>= *),
 # needed by some vendor crates
  pkgconf,
 # this is sometimes needed by rustc_llvm
@@ -54,7 +54,6 @@ Build-Depends:
  curl <pkg.rustc.dlstage0>,
  ca-certificates <pkg.rustc.dlstage0>,
 Build-Depends-Indep:
- clang-19:native,
  libssl-dev,
 Build-Conflicts: gdb-minimal (<< 8.1-0ubuntu6) <!nocheck>
 Standards-Version: 4.6.2
```

You'll also need to _add_ certain `Build-Depends` required to build LLVM:

```diff
@@ -37,6 +33,10 @@ Build-Depends:
  libgit2-dev (<< *),
  libhttp-parser-dev,
  libsqlite3-dev,
+# Required for llvm build
+ autotools-dev,
+ m4,
+ ninja-build,
 # test dependencies:
  binutils (>= *) <!nocheck> | binutils-* <!nocheck>,
  git <!nocheck>,
```

Finally, you can remove the binary package dependencies as well:

```diff
@@ -157,7 +156,7 @@ Description: Rust debugger (gdb)
 Package: rust-1.83-lldb
 Architecture: all
 # When updating, also update rust-lldb.links
-Depends: lldb-19, ${misc:Depends}, python3-lldb-19
+Depends: ${misc:Depends}
 Replaces: rustc (<< 1.1.0+dfsg1-1)
 Description: Rust debugger (lldb)
  Rust is a curly-brace, block-structured expression language.  It
@@ -271,7 +271,6 @@ Description: Rust formatting helper
 Package: rust-<X.Y>-all
 Architecture: all
 Depends: ${misc:Depends}, ${shlibs:Depends},
- llvm-*,
  rustc-<X.Y> (>= ${binary:Version}),
  rustfmt-<X.Y> (>= ${binary:Version}),
  rust-<X.Y>-clippy (>= ${binary:Version}),
```

#### Modifying debian/config.toml.in

Remove the option declaring LLVM as a dynamically-linked library (as opposed to the default statically-linked library):

```diff
--- a/debian/config.toml.in
+++ b/debian/config.toml.in
@@ -68,9 +68,6 @@ profiler = false

 )dnl

-[llvm]
-link-shared = true
-
 [rust]
 jemalloc = false
 optimize = MAKE_OPTIMISATIONS
```

The lines pointing `rustc` to the proper system LLVM tools can be removed in favor of using the default vendored LLVM:

```diff
--- a/debian/config.toml.in
+++ b/debian/config.toml.in
@@ -31,25 +31,6 @@ optimized-compiler-builtins = false
 [install]
 prefix = "/usr/lib/rust-RUST_VERSION"

-[target.DEB_BUILD_RUST_TYPE]
-llvm-config = "LLVM_DESTDIR/usr/lib/llvm-LLVM_VERSION/bin/llvm-config"
-linker = "DEB_BUILD_GNU_TYPE-gcc"
-PROFILER_PATH
-
-ifelse(DEB_BUILD_RUST_TYPE,DEB_HOST_RUST_TYPE,,
-[target.DEB_HOST_RUST_TYPE]
-llvm-config = "LLVM_DESTDIR/usr/lib/llvm-LLVM_VERSION/bin/llvm-config"
-linker = "DEB_HOST_GNU_TYPE-gcc"
-PROFILER_PATH
-
-)dnl
-ifelse(DEB_BUILD_RUST_TYPE,DEB_TARGET_RUST_TYPE,,DEB_HOST_RUST_TYPE,DEB_TARGET_RUST_TYPE,,
-[target.DEB_TARGET_RUST_TYPE]
-llvm-config = "LLVM_DESTDIR/usr/lib/llvm-LLVM_VERSION/bin/llvm-config"
-linker = "DEB_TARGET_GNU_TYPE-gcc"
-PROFILER_PATH
-
-)dnl
 [target.wasm32-wasi]
 wasi-root = "/usr"
 profiler = false
```

#### Modifying `debian/rules`

The build process must be modified somewhat in order to account for the newly-vendored LLVM.

```diff
--- a/debian/rules
+++ b/debian/rules
@@ -34,38 +34,37 @@ include debian/architecture.mk
 # for dh_install substitution variable
 export DEB_HOST_RUST_TYPE

+# Let rustbuild control whether LLVM is compiled with debug symbols, rather
+# than compiling with debug symbols unconditionally, which will fail on
+# 32-bit architectures
+CFLAGS := $(shell echo $(CFLAGS) | sed -e 's/\-g//')
+CXXFLAGS := $(shell echo $(CFLAGS) | sed -e 's/\-g//')
+
 # for dh_install substitution variable
 export RUST_LONG_VERSION
 export RUST_VERSION

 DEB_DESTDIR := $(CURDIR)/debian/tmp

-# Use system LLVM (comment out to use vendored LLVM)
-LLVM_VERSION = 19
-OLD_LLVM_VERSION = $(shell echo "$$(($(LLVM_VERSION)-1))")
-# used by the upstream profiler build script
-CLANG_RT_TRIPLE := $(shell llvm-config-$(LLVM_VERSION) --host-target)
-LLVM_PROFILER_RT_LIB = /usr/lib/clang/$(LLVM_VERSION)/lib/$(CLANG_RT_TRIPLE)/libclang_rt.profile
.a
-ifneq ($(wildcard $(LLVM_PROFILER_RT_LIB)),)
-# Clang per-target layout
-export LLVM_PROFILER_RT_LIB := /../../$(LLVM_PROFILER_RT_LIB)
-else
-# Clang legacy layout
-CLANG_RT_ARCH := $(shell echo '$(CLANG_RT_TRIPLE)' | cut -f1 -d-)
-ifeq ($(DEB_HOST_ARCH),armhf)
-CLANG_RT_ARCH := armhf
-endif
-export LLVM_PROFILER_RT_LIB := /usr/lib/clang/$(LLVM_VERSION)/lib/linux/libclang_rt.profile-$(CLANG_RT_ARCH).a
-endif
+# # Use system LLVM (comment out to use vendored LLVM)
+# LLVM_VERSION = 19
+# OLD_LLVM_VERSION = $(shell echo "$$(($(LLVM_VERSION)-1))")
+# # used by the upstream profiler build script
+# CLANG_RT_TRIPLE := $(shell llvm-config-$(LLVM_VERSION) --host-target)
+# LLVM_PROFILER_RT_LIB = /usr/lib/clang/$(LLVM_VERSION)/lib/$(CLANG_RT_TRIPLE)/libclang_rt.profi
le.a
+# ifneq ($(wildcard $(LLVM_PROFILER_RT_LIB)),)
+# # Clang per-target layout
+# export LLVM_PROFILER_RT_LIB := /../../$(LLVM_PROFILER_RT_LIB)
+# else
+# # Clang legacy layout
+# CLANG_RT_ARCH := $(shell echo '$(CLANG_RT_TRIPLE)' | cut -f1 -d-)
+# ifeq ($(DEB_HOST_ARCH),armhf)
+# CLANG_RT_ARCH := armhf
+# endif
+# export LLVM_PROFILER_RT_LIB := /usr/lib/clang/$(LLVM_VERSION)/lib/linux/libclang_rt.profile-$(
CLANG_RT_ARCH).a
+# endif
 # Cargo-specific flags
 export LIBSSH2_SYS_USE_PKG_CONFIG=1
-# Make it easier to test against a custom LLVM
-ifneq (,$(LLVM_DESTDIR))
-LLVM_LIBRARY_PATH := $(LLVM_DESTDIR)/usr/lib/$(DEB_HOST_MULTIARCH):$(LLVM_DESTDIR)/usr/lib
-LD_LIBRARY_PATH := $(if $(LD_LIBRARY_PATH),$(LD_LIBRARY_PATH):$(LLVM_LIBRARY_PATH),$(LLVM_LIBRAR
Y_PATH))
-export LD_LIBRARY_PATH
-endif
-
 ifneq (,$(filter parallel=%,$(DEB_BUILD_OPTIONS)))
 ifeq ($(DEB_HOST_ARCH),riscv64)
 NJOBS := -j $(patsubst parallel=%,%,$(filter parallel=%,$(DEB_BUILD_OPTIONS)))
```

It's no longer necessary to set certain configuration variables:

```diff
@@ -257,8 +256,6 @@ debian/config.toml: debian/config.toml.in debian/rules debian/preconfigure.st
amp
                -DDEB_TARGET_GNU_TYPE="$(DEB_TARGET_GNU_TYPE)" \
                -DMAKE_OPTIMISATIONS="$(MAKE_OPTIMISATIONS)" \
                -DVERBOSITY="$(VERBOSITY)" \
-               -DLLVM_DESTDIR="$(LLVM_DESTDIR)" \
-               -DLLVM_VERSION="$(LLVM_VERSION)" \
                -DRUST_BOOTSTRAP_DIR="$(RUST_BOOTSTRAP_DIR)" \
                -DRUST_VERSION="$(RUST_VERSION)" \
                -DPROFILER_PATH="profiler = \"$(LLVM_PROFILER_RT_LIB)\"" \
```

The `check-no-old-llvm` rule and certain other checks also become obsolete:

```diff
@@ -272,12 +269,7 @@ ifneq (,$(filter $(DEB_BUILD_ARCH), armhf armel i386 mips mipsel powerpc pow
erpc
        sed -i -e 's/^debuginfo-level = .*/debuginfo-level = 0/g' "$@"
 endif

-check-no-old-llvm:
-       # fail the build if we have any instances of OLD_LLVM_VERSION in debian, except for debian/changelog
-       ! grep --color=always -i '\(clang\|ll\(..\|d\)\)-\?$(subst .,\.,$(OLD_LLVM_VERSION))' --exclude=changelog --exclude=copyright --exclude='*.patch' --exclude-dir='.debhelper' -R debian
-.PHONY: check-no-old-llvm
-
-debian/dh_auto_configure.stamp: debian/config.toml check-no-old-llvm
+debian/dh_auto_configure.stamp: debian/config.toml
        # fail the build if the vendored sources info is out-of-date
        CARGO_VENDOR_DIR=$(CURDIR)/vendor /usr/share/cargo/bin/dh-cargo-vendored-sources
        # fail the build if we accidentally vendored openssl, indicates we pulled in unnecessary dependencies
@@ -365,13 +357,6 @@ ifneq (,$(filter $(DEB_BUILD_ARCH), armhf))
   FAILED_TESTS += | grep -v '^test \[debuginfo-gdb\] src/test/debuginfo/'
 endif
 override_dh_auto_test-arch:
-       # ensure that rustc_llvm is actually dynamically linked to libLLVM
-       set -e; find build/*/stage2/lib/rustlib/* -name '*rustc_llvm*.so' | \
-       while read x; do \
-               stat -c '%s %n' "$$x"; \
-               objdump -p "$$x" | grep -q "NEEDED.*LLVM"; \
-               test "$$(stat -c %s "$$x")" -lt 6000000; \
-       done
 ifeq (, $(filter nocheck,$(DEB_BUILD_PROFILES)))
 ifeq (, $(filter nocheck,$(DEB_BUILD_OPTIONS)))
        # there's a test that tests stage0 rustc, so we need to use system rustc to do that
```

Finally, we can clean up the LLVM source directory after installation to save on disk space:

```diff
@@ -507,6 +492,8 @@ endif
 override_dh_install-indep:
        dh_install
        $(RM) -rf $(SRC_CLEAN:%=debian/rust-$(RUST_VERSION)-src/src/usr/src/rustc-$(RUST_LONG_VERSION)/%)
+       # Get rid of src/llvm-project
+       $(RM) -rf debian/rust-$(RUST_VERSION)-src/usr/src/rustc-$(RUST_LONG_VERSION)/src/llvm-project
        # Get rid of lintian warnings
        find debian/rust-$(RUST_VERSION)-src/usr/src/rustc-$(RUST_LONG_VERSION) \
                \( -name .gitignore \
```

#### LLVM copyright stanza

We also need to re-include the LLVM copyright stanza in `debian/copyright`:

```diff
--- a/debian/copyright
+++ b/debian/copyright
@@ -919,6 +919,10 @@ Files-Excluded:
  vendor/zeroize_derive-1.4.2
 # DO NOT EDIT above, AUTOGENERATED

+Files: src/llvm-project/*
+Copyright: 2003-2025 University of Illinois at Urbana-Champaign
+License: Apache-2.0 with LLVM exception
+
 Files: C*.md
        R*.md
        Cargo.lock
```

#### Re-including the LLVM source

You can now {ref}`regenerate the orig tarball <rust-generating-the-orig-tarball>`, which should now include the upstream LLVM source in `src/llvm-project`.

After regenerating the orig tarball, get all the new LLVM files and overlay them on your working directory:

<!-- TODO(Ruan): I dropped the `cd ..`/`cd -` prompt-filler (the terminal block declares the working directory itself) and re-centered these commands on the parent directory. Please verify they match your real workflow, and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc
:user: dev
:host: ubuntu

tar -xf rustc/rustc-<X.Y>_<X.Y.Z>+dfsg~<series>.orig.tar.xz
cp -ra rustc-<X.Y.Z>-src/src/llvm-project rustc/src
```

Finally, you can add the vendored LLVM source to Git as well:

```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git add src/llvm-project
```

```{include} common/empty-directories-notice.md

```


#### Lintian

When you vendor LLVM, you are likely to encounter Lintian warnings related to binaries in the LLVM source directory. These files are part of the upstream LLVM test suite, and the warnings can be safely ignored.

(rust-vendoring-libgit2)=
### Vendoring `libgit2`

A common problem when backporting is that the version of the `libgit2-dev` C library in the target Ubuntu release is too old for what the backported version of `rustc` requires. In that case, the {lpsrc}`libgit2 C library <libgit2>` must be vendored. The `libgit2` library is already bundled in the vendored `libgit2-sys` crate but is typically stripped from the tarball during packaging; the following steps restore its source and remove the dependency on `libgit2-dev`.


#### Re-including `libgit2` in `Files-Excluded`

Comment out `libgit2` from `Files-Excluded` in `debian/copyright`, so next time you regenerate the tarball, it's included within the files:

```diff
--- a/debian/copyright
+++ b/debian/copyright
@@ -43,7 +43,7 @@ Files-Excluded:
 # Embedded C libraries
  vendor/curl-sys-*/curl
  vendor/libdbus-sys-*/vendor
- vendor/libgit2-sys-*/libgit2
+# vendor/libgit2-sys-*/libgit2
  vendor/libssh2-sys-*/libssh2
  vendor/libsqlite3-sys-*/sqlite3
  vendor/libsqlite3-sys-*/sqlcipher
```


#### Removing `libgit2-dev` and `libhttp-parser-dev` from `Build-Depends`

You must also comment out `libgit2-dev` and `libhttp-parser-dev` from `Build-Depends` in `debian/control`. `libhttp-parser-dev` is removed because it's also included within the vendored `libgit2` source code.

```diff
--- a/debian/control
+++ b/debian/control
@@ -33,9 +33,9 @@ Build-Depends:
  bash-completion,
  libcurl4-gnutls-dev | libcurl4-openssl-dev,
  libssh2-1-dev,
- libgit2-dev (>= 1.9.0~~),
- libgit2-dev (<< 1.10~~),
- libhttp-parser-dev,
+# libgit2-dev (>= 1.9.0~~),
+# libgit2-dev (<< 1.10~~),
+# libhttp-parser-dev,
  libsqlite3-dev,
 # test dependencies:
  binutils (>= 2.26) <!nocheck> | binutils-2.26 <!nocheck>,
```

#### Editing the patch

After that, we must edit the patch removing vendored C crates, so the vendored version is used properly:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

quilt push prune/d-0010-cargo-remove-vendored-c-crates.patch
```

Edit `src/tools/cargo/Cargo.toml` to re-include the `vendored-libgit2` feature:

```diff
  [features]
+ vendored-libgit2 = ["libgit2-sys/vendored"]
```

When you refresh the patch and pop everything off again, the patch diff should look something like this:

```diff
--- a/debian/patches/prune/d-0010-cargo-remove-vendored-c-crates.patch
+++ b/debian/patches/prune/d-0010-cargo-remove-vendored-c-crates.patch
@@ -22,12 +22,12 @@ Forwarded: not-needed
  rustc-hash = "2.1.1"
  rustc-stable-hash = "0.1.1"
  rustfix = { version = "0.9.0", path = "crates/rustfix" }
-@@ -268,10 +268,8 @@
+@@ -268,10 +268,9 @@
  doc = false

  [features]
 -vendored-openssl = ["openssl/vendored"]
--vendored-libgit2 = ["libgit2-sys/vendored"]
+ vendored-libgit2 = ["libgit2-sys/vendored"]
 +# Debian: removed vendoring flags
  # This is primarily used by rust-lang/rust distributing cargo the executable.
 -all-static = ['vendored-openssl', 'curl/static-curl', 'curl/force-system-lib-on-osx', 'vendored-libgit2']
```


#### Re-including the `libgit2` source

You can now {ref}`regenerate the orig tarball <rust-generating-the-orig-tarball>`, which should now include the upstream `libgit2` source in `vendor/libgit2-sys-<version>/libgit2`.

After regenerating the orig tarball, get all the new `libgit2` files and overlay them on your working directory:

<!-- TODO(Ruan): I dropped the `cd ..`/`cd -` prompt-filler (the terminal block declares the working directory itself) and re-centered these commands on the parent directory. Please verify they match your real workflow, and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc
:user: dev
:host: ubuntu

tar -xf rustc/rustc-<X.Y>_<X.Y.Z>+dfsg~<series>.orig.tar.xz
cp -ra rustc-<X.Y.Z>-src/vendor/libgit2-sys-<version>/libgit2 rustc/vendor/libgit2-sys-<version>/
```

Finally, you can add the vendored `libgit2` source to Git as well:

```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git add vendor/libgit2-sys-<version>/libgit2
```

```{include} common/empty-directories-notice.md

```

### Disabling `dh-cargo`

Earlier Ubuntu releases may not have access to {lpsrc}`dh-cargo` for the purposes of validating the custom `XS-Vendored-Sources-Rust` field in `debian/control`. If this is the case, then it must be removed from the build dependencies and build scripts.


#### Removing `dh-cargo` from `Build-Depends`

```diff
--- a/debian/control
+++ b/debian/control
@@ -12,7 +12,7 @@ Rules-Requires-Root: no
 Build-Depends:
  debhelper (>= 9),
  debhelper-compat (= 13),
- dh-cargo (>= 28ubuntu1~),
+# dh-cargo (>= 28ubuntu1~),
  dpkg-dev (>= 1.17.14),
  python3:native,
  cargo-1.85 | cargo-1.86 <!pkg.rustc.dlstage0>,
```

#### Removing the `Vendored-Sources-Rust` check

`debian/rules` must be modified so it doesn't try to use `dh-cargo` to validate `Vendored-Sources-Rust`:

```diff
--- a/debian/rules
+++ b/debian/rules
@@ -278,8 +278,6 @@ check-no-old-llvm:
 .PHONY: check-no-old-llvm

 debian/dh_auto_configure.stamp: debian/config.toml check-no-old-llvm
-       # fail the build if the vendored sources info is out-of-date
-       CARGO_VENDOR_DIR=$(CURDIR)/vendor /usr/share/cargo/bin/dh-cargo-vendored-sources
        # fail the build if we accidentally vendored openssl, indicates we pulled in unnecessary dependencies
        test ! -e vendor/openssl-src-*
        # fail the build if our version contains ~exp and we are not releasing to experimental
```


### Reverting from `pkgconf` to `pkg-config`

[`pkgconf`](http://pkgconf.org/) is a drop-in modern replacement for the older [`pkg-config`](https://www.freedesktop.org/wiki/Software/pkg-config/), but if you get an error stating that `the pkg-config command could not be found`, then your target Ubuntu release is likely too old to have `pkgconf`. In this case, we must fall back on using `pkg-config` instead.


#### Editing `Build-Depends`

```diff
--- a/debian/control
+++ b/debian/control
@@ -23,7 +23,7 @@ Build-Depends:
  libclang-common-19-dev (>= 1:19.1.2),
  cmake (>= 3.0) | cmake3,
 # needed by some vendor crates
- pkgconf,
+ pkg-config,
 # this is sometimes needed by rustc_llvm
  zlib1g-dev:native,
  zlib1g-dev,
```

#### Editing `debian/rules`

`debian/rules` must be modified so Cargo uses `pkg-config` instead of `pkgconf`:

```diff
--- a/debian/rules
+++ b/debian/rules
@@ -59,6 +59,7 @@ export LLVM_PROFILER_RT_LIB := /usr/lib/clang/$(LLVM_VERSION)/lib/linux/libclang
 endif
 # Cargo-specific flags
 export LIBSSH2_SYS_USE_PKG_CONFIG=1
+export PKG_CONFIG=pkg-config
 # Make it easier to test against a custom LLVM
 ifneq (,$(LLVM_DESTDIR))
 LLVM_LIBRARY_PATH := $(LLVM_DESTDIR)/usr/lib/$(DEB_HOST_MULTIARCH):$(LLVM_DESTDIR)/usr/lib
```


### Outdated `cmake`

If the version of {lpsrc}`cmake` in the archive is too old, we can't just update the `cmake` version in the archive. This would change how countless other packages were built. Instead, we use {lpsrc}`cmake-mozilla`, which is updated specifically for backports to use.

Add `cmake-mozilla` to the possible `cmake` options in the `Build-Depends` of `debian/control`:

```diff
--- a/debian/control
+++ b/debian/control
@@ -21,7 +21,7 @@ Build-Depends:
  llvm-19-tools:native,
  libclang-rt-19-dev (>= 1:19.1.2),
  libclang-common-19-dev (>= 1:19.1.2),
- cmake (>= 3.0) | cmake3,
+ cmake (>= 3.0) | cmake3 | cmake-mozilla (>= 3.0),
 # needed by some vendor crates
  pkgconf,
 # this is sometimes needed by rustc_llvm
```

### Outdated `debhelper-compat`

[`debhelper-compat`](https://www.man7.org/linux/man-pages/man7/debhelper.7.html#COMPATIBILITY_LEVELS) serves as a way of denoting a versioned build dependency on a specific version of {manpage}`debhelper(7)`.

If your target Ubuntu release doesn't have `debhelper-compat`, you can downgrade the required version in `debian/control`, but you must adjust your packaging accordingly. These changes can often be quite significant.

For instance, reverting to version 12 from version 13 requires using an older format of substitution variables in debian install files:

```diff
--- a/debian/libstd-rust-X.Y-dev.install.in
+++ b/debian/libstd-rust-X.Y-dev.install.in
@@ -1 +1 @@
-usr/lib/rust-${env:RUST_VERSION}/lib/rustlib/${env:DEB_HOST_RUST_TYPE}/lib/
+usr/lib/rust-@RUST_VERSION@/lib/rustlib/@DEB_HOST_RUST_TYPE@/lib/
```

You can cherry-pick the following commit and deal with the merge conflicts if you're going from 13->12. It also works as a reference for all the changes you'll have to make:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git cherry-pick 20ce525927c2e9176dd3c7209968038b09a49a25
```


### Failing `rustdoc-ui` tests

For older Ubuntu releases (likely those with `make < 4.4`), it's possible for emitted `job-server` warnings to cause `rustdoc-ui` tests which use byte-for-byte standard error comparisons to fail.

This is a [known issue](https://github.com/rust-lang/cargo/issues/14407) with `jobserver-rs` — it's even noted in the [`rustc` book](https://doc.rust-lang.org/stable/rustc/jobserver.html#gnu-make).

If this happens, try {ref}`building in a PPA <rust-ppa-build>`. There's a good chance our actual build infrastructure doesn't trigger those warnings and passes the tests.

:::{note}
More investigation is needed to figure out why the tests fail in local build environments and succeed in PPAs.
:::


### Missing OpenSSL

If you get a message similar to the following:

```text
  The system library `openssl` required by crate `openssl-sys` was not found.
  The file `openssl.pc` needs to be installed and the PKG_CONFIG_PATH environment variable must contain its parent directory.
  The PKG_CONFIG_PATH environment variable is not set.

  HINT: if you have installed the library, try setting PKG_CONFIG_PATH to the directory containing `openssl.pc`.


  --- stderr
  thread 'main' panicked at /<<PKGBUILDDIR>>/vendor/openssl-sys-0.9.102/build/find_normal.rs:190:5:


  Could not find directory of OpenSSL installation, and this `-sys` crate cannot
  proceed without this knowledge. If OpenSSL is installed and this crate had
  trouble finding it,  you can set the `OPENSSL_DIR` environment variable for the
  compilation process.

  Make sure you also have the development packages of openssl installed.
  For example, `libssl-dev` on Ubuntu or `openssl-devel` on Fedora.
```

Then the error message is accurate. Add `libssl-dev` to `Build-Depends` within `debian/control`:

```diff
@@ -29,6 +29,7 @@ Build-Depends:
  libcurl4-gnutls-dev | libcurl4-openssl-dev,
  libssh2-1-dev,
  libsqlite3-dev,
+ libssl-dev,
 # Required for llvm build
  autotools-dev,
  m4,
```


### RISC-V "Z" Extension Issues

Certain tests may fail on {term}`RISC-V` because older versions of {lpsrc}`binutils` don't know how to handle newer RISC-V extensions included with the {ref}`newly-vendored LLVM <rust-vendoring-llvm>`. Therefore, these extensions must be removed from the vendored LLVM.


(rust-disabling-zicsr)=
#### Disabling `zicsr` (LLVM 18+)

There exists a patch which disables the [`zicsr`](https://www.five-embeddev.com/riscv-user-isa-manual/latest-adoc/zicsr) RISC-V extension:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git cherry-pick e7285a65b8ae134c7bd506e23beef4a3f088eab5
```

This works for LLVM 18. To disable `zicsr` on LLVM 19+, you must also include an update to this patch:

```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git cherry-pick eea627ceb5ec7ab312a10aafaa191c602efd561a
```


#### Disabling `zmmul` (LLVM 19+)

LLVM 19 also added the [`zmmul`](https://www.five-embeddev.com/riscv-user-isa-manual/latest-adoc/m-st-ext.html#_zmmul_extension_version_1_0) RISC-V extension, which _also_ isn't supported on older versions of `binutils`.

There is a patch that disables `zmmul`. It's intended to be overlaid on top of the {ref}`zicsr removal patch <rust-disabling-zicsr>`, but it will be able to apply cleanly with minimal changes:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

git cherry-pick 9b5dda44b0de0a3e1e9dfd552e6097c08aed298f
```


### No space left on device

Sometimes, especially when vendoring {ref}`LLVM <rust-vendoring-llvm>` or {ref}`libgit2 <rust-vendoring-libgit2>`, the build will succeed locally but fail in a PPA due to the PPA builder running out of space.

Consult the failing PPA buildlog for a "No space left on device" message to confirm that this is the cause. Take note of the point in `debian/rules` in which the PPA builder runs out of space.

Then, right before the builder runs out of space, add some diagnostic information:

```makefile
	@echo "------- disk usage -------"
	-df -h /
	@echo "------- inode usage -------"
	-df -ih /
	@echo "------- top space hogs in cwd -------"
	-du -xh $(CURDIR) | sort -h | tail -n 20
```

Hopefully, the PPA builder will run out of space _past_ the point at which `stage0`, `stage1`, and `test` artifacts are no longer needed. In that case, they can simply be deleted earlier than usual:

```makefile
	$(RM) -rf $(CURDIR)/build/$(DEB_BUILD_RUST_TYPE)/test
	$(RM) -rf $(CURDIR)/build/$(DEB_BUILD_RUST_TYPE)/stage0-rustc
	$(RM) -rf $(CURDIR)/build/$(DEB_BUILD_RUST_TYPE)/stage1-rustc
```

(rust-stage0-bootstrap)=
### Using an upstream stage0 bootstrap toolchain

If no packaged version of the Rust toolchain is available to use for bootstrapping, it is possible to use the stage0 compiler provided by the upstream Rust project. These are pre-built binaries of the previous Rust release, which can be used to build the new Rust version from source. To identify a package built in this way, include `~stage0` in the version string just before the hyphen, for example `1.92.0+dfsg~24.04~stage0-0ubuntu1~24.04.3`.

Additionally, ensure that the correct RISC-V target is set before generating the stage0 compiler. This process is detailed in the {ref}`Rolling back the RVA23 target <rust-rolling-back-the-rva23-target>` section above.

After creating an entry in `debian/changelog` with the appropriate version string, run the following command to generate the stage0 tarball:

<!-- TODO(Ruan): Run this and paste the real output. -->
```{terminal}
:copy:
:dir: ~/rustc/rustc
:user: dev
:host: ubuntu

RUST_BOOTSTRAP_DIR=~/.rustup/toolchains/<...> debian/rules source_orig-stage0
```

This downloads binaries of the stage0 compiler for all Ubuntu-supported architectures and bundles them into a component tarball `rustc_<...>.orig-stage0.tar.xz`. A few more steps may be needed:

1. Rename the stage0 tarball to follow the same filename format as the other orig tarballs, e.g. `rustc-1.92_1.92.0+dfsg~24.04~stage0.orig-stage0.tar.xz`. Otherwise, the packaging tools do not find it.
1. Clean up any modified files, with the exception of the newly created `stage0` directory, which should be kept.
1. In `debian/control`, remove the Build-Depends entries for `dh-cargo`, `cargo-<...>`, and `rustc-<...>`.
1. Comment out this line in `debian/rules` which would otherwise cause the build to fail due to not finding the bootstrapping compiler in its ordinary location:
    ```
    $(error No suitable Rust toolchain found to bootstrap Rust $(RUST_VERSION))
    ```
1. Comment out this line in `debian/rules` which would otherwise cause the build to fail due to not finding `cargo`:
    ```
    CARGO_BIN="$(RUST_BOOTSTRAP_DIR)/bin/cargo" CARGO_VENDOR_DIR=$(CURDIR)/vendor debian/dh-cargo-vendored-sources
    ```

The stage0 tarball is rather large, which means that uploading to a PPA may take a while. After a successful PPA build, do the following:

1. Delete the stage0 tarball (or move it elsewhere).
1. Remove `~stage0` from the version string.
1. Revert the changes to `debian/rules` and `debian/control`.
1. Remove the `stage0` directory from the source tree.
1. Configure a second PPA to use the first PPA for dependencies. Upload to a second PPA to build the package again using the previous build as a bootstrapping toolchain.

In this way, the final version of the package does not need to include stage0 binaries inside the source package, which would not be permitted in an upload to the Ubuntu archive.

:::{note}
If stage0 bootstrapping is only needed for specific architectures, the stage0 tarball should be trimmed down to only include the binaries for those architectures. In this case, in the `debian/control` file, instead of removing the Build-Depends entries for `cargo-<...>` and `rustc-<...>`, add architecture restrictions to them so that the dependencies are only removed for the relevant architectures. For example, if stage0 bootstrapping is needed for rustc-1.92 only for `armhf` and `i386`, the Build-Depends entries would be modified as follows:

```diff
- cargo-1.91 | cargo-1.92 <!pkg.rustc.dlstage0>,
+ cargo-1.91 | cargo-1.92 [!armhf !i386] <!pkg.rustc.dlstage0>,
- rustc-1.91 | rustc-1.92 <!pkg.rustc.dlstage0>,
+ rustc-1.91 | rustc-1.92 [!armhf !i386] <!pkg.rustc.dlstage0>,
```
:::