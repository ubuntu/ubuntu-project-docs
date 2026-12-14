(how-to-package-a-rust-binary-crate)=
# How to package a Rust binary crate

This is a practical step-by-step tutorial for creating an Ubuntu
{term}`binary package` of a Rust binary
[crate](https://doc.rust-lang.org/book/ch07-01-packages-and-crates.html). For a
general background of Rust
packaging in Debian and Ubuntu, consult the
[Debian Rust Team Book](https://rust-team.pages.debian.net/book/intro.html).

This guide assumes you have the standard development tools set up on your
system. Consult the
{ref}`getting set up <how-to-set-up-for-ubuntu-development>` article for more
information.

In this tutorial, you create an Ubuntu package for
[`prettyhello`](https://crates.io/crates/prettyhello), a simple Rust application
that prints a colorful greeting tailored to your operating system.

:::{important}
This is *not* a general guide to Ubuntu packaging. This guide is targeted
towards experienced package maintainers who wish to know how to package binary
Rust crates.
:::


## Setting up the package with `ubucargo`

[`ubucargo`](https://github.com/canonical/ubucargo) automatically translates an
{term}`upstream` crate from [crates.io](https://crates.io/) to an Ubuntu
package. It is a wrapper around {manpage}`debcargo(1)`, the corresponding tool
used by the Debian Rust Team, and adapts its output for Ubuntu. It does most of
the actual packaging work on its own.

:::{note}
`ubucargo` is currently experimental. Its interface and behavior may change.
:::

Use `apt` to install dependencies of `ubucargo`. On Ubuntu 26.04 LTS:

```none
# apt update && apt install -y cargo debcargo devscripts dpkg-dev distro-info \
    ubuntu-dev-tools ubuntu-keyring quilt curl gnupg pkg-config libssl-dev
```

Then use `cargo install` to install the latest version of `ubucargo` itself:

```none
$ cargo install ubucargo
```

By default, Cargo installs `ubucargo` in `~/.cargo/bin`, so make sure that
directory is on your `PATH`.

:::{tip}
On Ubuntu 24.04 LTS, the packaged Rust toolchain and `debcargo` are too old to
work with `ubucargo`. Consult the [`ubucargo` installation
instructions](https://github.com/canonical/ubucargo#installation) for how to
install newer versions.
:::

Use `ubucargo package` to get `prettyhello` from `crates.io` and set up the
packaging files:

```none
$ ubucargo package prettyhello
$ cd rust-prettyhello
```

`ubucargo` creates the source package in `./rust-prettyhello` and places the
{term}`orig tarball` next to it, `rust-prettyhello_0.2.1.orig.tar.gz`. The
command will likely print the following lines:

```none
FIXME found in the following files.
	 •  debian/control
	 •  debian/copyright
```

This is normal. `ubucargo` cannot infer all information about the package
automatically. These issues are fixed later in the tutorial.


## Introduction to the Rust package

`ubucargo` performs the vast majority of packaging work automatically, but it's
useful to know the Rust-specific parts of the different package files.

If you are already familiar with Rust packages and wish to immediately
continue the process of packaging `prettyhello`, skip directly to the
{ref}`Ubuntu-specific changes <package-rust-binary-ubuntu-changes>` section
below.


### Package name

Even though the Rust crate itself is called `prettyhello`, the Ubuntu package is
called `rust-prettyhello` due to Debian/Ubuntu Rust package [naming
policy](https://rust-team.pages.debian.net/book/policy.html#package-naming). All
Rust {term}`source package` names begin with `rust-`.


(package-rust-binary-debcargo-toml)=
### `debian/debcargo.toml`

`debian/debcargo.toml` is the configuration file that `ubucargo` passes to
`debcargo` when it generates the packaging. It can be used to adjust how the
package is generated, such as excluding upstream files, adding Ubuntu packages
as extra dependencies, or removing Cargo features. A full list of options is
available in the
[`debcargo.toml.example`](https://salsa.debian.org/rust-team/debcargo/-/blob/master/debcargo.toml.example).
After making changes to `debcargo.toml`, run `ubucargo package` again to
regenerate the packaging.

Many of the settings in `debcargo.toml` can be used to shape how the
`debian/control` file is generated, and this is preferred compared to manually
editing `debian/control` after it is generated. Consult the
{ref}`package-rust-binary-ubucargo-state` section for more information.

### `debian/cargo-checksum.json`

When [Cargo](https://doc.rust-lang.org/cargo/) is used to build Debian/Ubuntu
packages, it must verify the checksum of the crates it uses.
`cargo-checksum.json` is the checksum of the original {term}`upstream` crate
with the `"files"` section emptied so any applied {term}`patches <patch>` don't
trigger a checksum mismatch.


(package-rust-binary-debian-control)=
### `debian/control`

The Ubuntu/Debian {term}`archives <archive>` don't just contain binary crates—
they also contain many *library crate packages*. Unlike binary crate packages,
library crate packages in Ubuntu and Debian are just source code.

Usually, when a Debian/Ubuntu binary Rust package needs dependencies, instead of
using `crates.io`, it instead installs the needed library crate packages from
the archive into a local repository and uses those instead. Therefore, a Rust
crate's dependencies must correspond to actual library crate packages in the
archive.

:::{note}
While *most* Rust packages in Ubuntu use library crate packages from the
archive, not *all* of them do. Unique to Ubuntu, Rust packages in the
{term}`main` {term}`component` may have their dependencies
{term}`vendored <vendored dependency>`. Consult the
{ref}`Rust code in main <mir-rust>` article for more information on vendored
dependencies.
:::

In our example, `prettyhello` just has one dependency: `owo-colors` version 3 or
4. This can be verified in its `Cargo.toml`:

```toml
[dependencies]
owo-colors = ">=3, <5"
```

`ubucargo` takes all direct dependencies of a Rust crate and translates them
into the following build dependencies in `debian/control`:

```none
Build-Depends-Arch: cargo:native,
 rustc:native (>= 1.85),
 libstd-rust-dev,
 librust-owo-colors+default-dev (<< 5),
 librust-owo-colors+default-dev (>= 3)
```

The `+default` in the package name signifies that only the default feature flags
are used.

:::{tip}
To check whether these dependencies are available in the current Ubuntu
{term}`devel` release, run `ubucargo deps` inside the package directory.
:::

Additionally, for purely informational purposes, `debian/control` contains two
additional custom fields denoting the upstream Rust crate name and version:

```none
X-Cargo-Crate: prettyhello
X-Cargo-Crate-Version: 0.2.1
```

Instead of editing `debian/control` directly, packaging changes should be made in
{ref}`package-rust-binary-debcargo-toml` when possible for ease of maintenance.
Consult the {ref}`package-rust-binary-ubucargo-state` section for more
information.


(package-rust-binary-ubucargo-state)=
### `debian/ubucargo-state.json`

`debian/ubucargo-state.json` records digests of the files that `ubucargo` last
generated. When you run `ubucargo package` again, it uses this to detect files
that you have edited by hand; in this case `ubucargo` writes to a corresponding
`.debcargo.hint` file for comparison instead of overwriting your changes.

For example, if you have manually edited the `debian/control` file, running
`ubucargo package` will not overwrite it but will write to
`debian/control.debcargo.hint` instead. The disadvantage is that if the
generated file later changes, such as when updating to a new upstream version,
you would then be responsible for manually incorporating updates from
`debian/control.debcargo.hint` back into `debian/control`. Most common changes
to the `debian/control` file can be achieved with a configuration in
`debcargo.toml`, and this is preferred whenever possible because it makes the
package easier to maintain compared to manually editing the `debian/control`
file.


### `debian/rules`

The file itself is short, but adding `--buildsystem cargo` to all
{manpage}`debhelper(7)` invocations significantly changes what certain
`debhelper` rules do behind the scenes. The modified rules are described in the
following sections:


(package-rust-binary-auto-configure)=
#### `dh_auto_configure`

The configure step consists of

1. copying the `debian/cargo-checksum.json` file to the place Cargo expects it
to be,
1. baking in flags used for all Rust package builds, and
1. writing a `config.toml` file, which replaces the standard `crates.io` source
with a local directory registry.

The final step is needed because, as stated
{ref}`above <package-rust-binary-debian-control>`, most Rust binary packages in
Ubuntu must use the packaged Ubuntu library crates from the archive as their
source for dependencies.


#### `dh_auto_build`

Since `prettyhello` is a binary crate, nothing happens in this step. Rust
compilation is deliberately deferred to the
{ref}`installation step described below <package-rust-binary-auto-install>`.

For library crates, this step copies the crate source into a staging tree.


#### `dh_auto_test`

As shown in `debian/rules`, the testing step has been overridden to run
`cargo test --all`, meaning that the tests are run across the entire workspace,
not just the default package.


(package-rust-binary-auto-install)=
#### `dh_auto_install`

This step runs `cargo install`, which both compiles and places the built binary
in its intended place. Somewhat counterintuitively, this step is where all the
compilation of Rust code actually happens.

After compilation and installation, the `Built-Using` and `Static-Built-Using`
fields in `debian/control`are generated by inspecting the actual dependency
graph and statically linked libraries.

For library crates, this step does not compile anything—it only copies the
staged source code into its intended system installation location.


#### `dh_auto_clean`

This step runs `cargo clean`, then removes the Cargo checksum file copied
over by the {ref}`configure step <package-rust-binary-auto-configure>`.


(package-rust-binary-ubuntu-changes)=
## Ubuntu-specific changes

`ubucargo` already adapts most of the packaging for Ubuntu. For example, it sets
the `Maintainer:` field in `debian/control` and the copyright of the `./debian`
directory in `debian/copyright` to `Ubuntu Developers`, and omits the Debian
Rust Team's {term}`VCS` links. A few changes still need to be made by hand:


### `debian/changelog`

`ubucargo` gives the package a {ref}`version string <version-strings>` suitable
for Ubuntu. Since `prettyhello` is being packaged directly for Ubuntu, it uses
`-0` as the Debian revision and sets the Ubuntu revision to `ubuntu1`:

```none
rust-prettyhello (0.2.1-0ubuntu1) UNRELEASED; urgency=medium

  * Package prettyhello 0.2.1 from crates.io.
    Generated with debcargo 2.8.4 and ubucargo 0.1.16.

 -- Jane Doe <jane.doe@canonical.com>  Thu, 01 Jan 1970 00:00:00 -0700
```

:::{tip}
See the {ref}`version string format docs <going-ahead-of-debian>` for an example
of packaging an upstream source not yet in Debian.
:::

Give your changelog entry the correct {term}`Ubuntu series <series>`
{term}`code name`. This example uses `resolute` for 26.04 LTS, but use
the current {term}`devel` release when following along this guide:

```diff
-rust-prettyhello (0.2.1-0ubuntu1) UNRELEASED; urgency=medium
+rust-prettyhello (0.2.1-0ubuntu1) resolute; urgency=medium
```


### `debian/control`

The automatically generated description is insufficient. Write a better one:

```diff
 Built-Using: ${cargo:Built-Using}
 Static-Built-Using: ${cargo:Static-Built-Using}
-Description: Pretty hello world
- This package contains the following binaries built from the Rust crate
- "prettyhello":
-  - prettyhello
+Description: Distro-specific hello world
+ This package prints a pretty colored greeting dependent on the user's
+ OS/Linux distro.
```


### Manpage

The manpage included with the Rust crate (`./prettyhello.1`) must be installed
during the package build. To do so, create a new `debian/prettyhello.manpages`
file containing the path to that manpage:

```none
$ echo 'prettyhello.1' > debian/prettyhello.manpages
```


## Fixing generated packaging issues

`ubucargo` is unable to do everything autonomously and will likely need some
help. The following section details files with common issues in the generated
packaging and how they must be fixed.


### `debian/control`

The proper `Section:` value must be given. Debian provides a
[full list](https://packages.debian.org/unstable/) of valid sections. In this
case, since `prettyhello` is a simple OS reporter, it belongs in the `utils`
section. We could fix this by updating the `debian/control` file directly:

```diff
 Source: rust-prettyhello
-Section: FIXME-IN-THE-SOURCE-SECTION
+Section: utils
 Build-Depends: debhelper-compat (= 13),
  dh-sequence-cargo
```

Run `ubucargo package` again, and `ubucargo` will notice that `debian/control`
has been manually edited, so it will leave it alone, writing the generated
output to `debian/control.debcargo.hint` for comparison.

A better approach is to set the `source.section` field in `debcargo.toml`:

```diff
 maintainer = "Ubuntu Developers <ubuntu-devel-discuss@lists.ubuntu.com>"
+
+[source]
+section = "utils"
```

Then the `debian/control` file generated by `ubucargo package` will already
have the correct value without needing a manual override. If you already edited
`debian/control` as shown above, your edit now matches the generated file, so
the next `ubucargo package` run no longer considers it to be a manual override,
and any `debian/control.debcargo.hint` file will be deleted.


### `debian/copyright`

The proper years must be given for the upstream crate copyright. In this
example, the crate is being packaged in 2027, but set the latter year to the
current year when following along. Additionally, remove the automatically
generated comment:

```diff
 Files: *
-Copyright: FIXME (overlay) UNKNOWN-YEARS Max Gilmour <max.gilmour@canonical.com>
+Copyright: 2026-2027 Max Gilmour <max.gilmour@canonical.com>
 License: AGPL-3.0-or-later
-Comment:
- FIXME (overlay): Since upstream copyright years are not available in
- Cargo.toml, they were extracted from the upstream Git repository. This may not
- be correct information so you should review and fix this before uploading to
- the archive.
```

If the `./LICENSE` file was given its own stanza, remove it. The license file is
bundled under the overall project's terms:

```diff
 Files: *
 Copyright: 2027 Max Gilmour <max.gilmour@canonical.com>
 License: AGPL-3.0-or-later
 
-Files: LICENSE
-Copyright: 2007 Free Software Foundation, Inc. <https://fsf.org/>
-License: UNKNOWN-LICENSE; FIXME (overlay)
-Comment:
- FIXME (overlay): These notices are extracted from files. Please review them
- before uploading to the archive.
-
 Files: debian/*
```


### Additional issues

Certain additional fixes may be necessary. To ensure that you have addressed all
potential issues, make sure that running `ubucargo package` no longer shows any
`FIXME`s.


## Test build

Your package is now ready to build. Run {manpage}`sbuild(1)` to test the package
build on your system, ensuring {manpage}`lintian(1)` checks are being run:

```none
$ sbuild --run-lintian
```

You should get a successful build with no Lintian warnings or errors (pedantic
or informational Lintian messages are OK).


## PPA build and installation

Create a {term}`PPA` to build the package:

```none
$ ppa create hello-rust
```

Build and upload the source package:

```none
$ dpkg-buildpackage -S -I -i -nc -d -sa
$ dput ppa:<lp_username>/hello-rust ../rust-prettyhello_0.2.1-0ubuntu1_source.changes
```


## Install and test the package

Once the PPA has build and published the package, install it in a {term}`LXC`
container of the current devel series. In this example, `resolute` is the devel
series:

```none
$ lxc launch ubuntu-daily:resolute hello-rust-test
$ lxc shell hello-rust-test
```

Add the PPA, update the package lists, and install the package:

```none
# add-apt-repository -y ppa:<lp_username>/hello-rust
# apt update
# apt install -y prettyhello
```

Finally, run the installed program and you should be greeted with a colourful
hello:

```none
$ prettyhello
```

Congratulations! You have successfully packaged a Rust binary crate for Ubuntu.


## Debian export

If the package would be a good fit for Debian, you can use `ubucargo` to export
it. In Debian, most Rust packages are hosted on Salsa in the
[`debcargo-conf`](https://salsa.debian.org/rust-team/debcargo-conf) monorepo.
Begin by creating a fork of `debcargo-conf` on Salsa and cloning it locally.
Then run the ubucargo export command, pointing it to your local `debcargo-conf`
checkout:

```none
$ ubucargo debian-export --debcargo-conf <path-to-your-debcargo-conf-directory>
Exported prettyhello to <path-to-your-debcargo-conf-directory>/src/prettyhello
From the debcargo-conf root, run
  REALVER=0.2.1 ./update.sh prettyhello
```

This creates a new directory `debcargo-conf/src/prettyhello` for your crate's
configuration (`debcargo.toml` and any overrides such as `debian/copyright`). To
complete the Debian packaging, follow the instructions in the output, running
`REALVER=0.2.1 ./update.sh prettyhello` in the debcargo-conf directory, then fix
any issues identified as FIXMEs. The generated Debian source package will be in
`debcargo-conf/build/prettyhello`. Setting `REALVER=0.2.1` is optional; if you
omit it, then `debcargo` will use the latest upstream crate version, which could
be different from the one that you packaged.

Note that unlike `ubucargo` which operates directly on a source package,
`debcargo-conf` keeps the generated source package in a separate directory from
the configuration, and only the configuration is committed into the Git
repository. The [Debian Rust Team
Book](https://rust-team.pages.debian.net/book/) is the reference for Debian's
Rust packaging policies and processes. The same packaging policies apply to
Ubuntu, even though Ubuntu does not have a monorepo comparable to
`debcargo-conf` and instead treats the Ubuntu Archive as the source of truth for
Rust packaging.
