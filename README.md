# Ubuntu project docs

This repository contains the sources for the [Ubuntu Project Documentation](https://ubuntu.com/project/docs/).

It is documentation about the workings of the Ubuntu project. These docs aim
to encompass the entirety of the processes that together form the
fundamentals of creating, releasing, and maintaining the Ubuntu Linux
distribution. The documentation is structured into three pillars:

* Governance and community
* Development
* Archive handling

## Publishing

The documentation is published using Sphinx and hosted on Read the Docs: [![Documentation Status](https://app.readthedocs.com/projects/canonical-ubuntu-projectubuntu/badge/?version=latest)](https://app.readthedocs.com/projects/canonical-ubuntu-projectubuntu/badge/?version=latest)

## Interactive features

A small number of pages ship client-side JavaScript for reader conveniences. Currently, the [`rustc` packaging](https://ubuntu.com/project/docs/maintainers/niche-package-maintenance/rustc/) guides include a "Fill in your values" panel (see `docs/_static/js/rustc_substitution.js`): it substitutes generic placeholders such as `<X.Y>` and `<release>` with reader-supplied values, stored in the reader's browser only. With JavaScript disabled the pages render exactly as before, so the canonical placeholders remain the source of truth for search and `llms.txt`.

## Contributing

See [How to contribute documentation](https://ubuntu.com/project/docs/contributors/contribute-docs/).
