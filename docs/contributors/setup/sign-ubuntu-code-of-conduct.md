(sign-ubuntu-code-of-conduct)=
# Sign the Ubuntu Code of Conduct

Signing the [Ubuntu Code of Conduct](https://launchpad.net/codeofconduct) is a
prerequisite for contributing to Ubuntu. It requires a GPG key associated with
your Launchpad account.

Complete the following steps in a Linux terminal.

## 1. Generate and publish a GPG Key

Generate the key, list it to find the key ID, and publish it to the Ubuntu
keyserver:

1. Generate a gpg key:

   

- Your Key ID is the 16-character hexadecimal string following `rsa4096/`.
- Your fingerprint is the long 40-character hexadecimal string on the line directly beneath `sec`.

## 2. Import the key to Launchpad

Copy your full 40-character fingerprint, go to the [Launchpad OpenPGP Keys Page](https://launchpad.net/~/+editpgpkeys), and add the key's fingerprint. Paste the fingerprint into the {guilabel}`Fingerprint` field and click {guilabel}`Import Key`.

Launchpad fetches your key from keyserver.ubuntu.com and sends an encrypted confirmation email to your registered email address.

## 3. Decrypt the confirmation email from Launchpad

Open the email from Launchpad and copy everything from
`-----BEGIN PGP MESSAGE-----` through `-----END PGP MESSAGE-----` into a text
file, then decrypt it:

1. Copy and paste the content of the message to a local text file.

1. Decrypt the message:

   

## 4. Download and sign the Code of Conduct

1. Visit the [Ubuntu Codes of Conduct](https://launchpad.net/codeofconduct) page.

1. - Download the latest Code of Conduct document (e.g., `UbuntuCodeofConduct-2.0.txt`)

1. Sign the file using a clear-text signature:

   

This creates a signed file named `UbuntuCodeofConduct-2.0.txt.asc` in the same directory.

## 5. Submit the signed Code of Conduct

Paste the entire contents of the {file}`UbuntuCodeofConduct-2.0.txt.asc` file (including the `-----BEGIN PGP SIGNED MESSAGE-----` header and `-----END PGP SIGNATURE-----` footer) into the submission box on the [Ubuntu Codes of Conduct](https://launchpad.net/codeofconduct) page.
