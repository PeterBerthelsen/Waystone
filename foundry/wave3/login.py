"""Use the Google CLI's native macOS Keychain, with an optional noninteractive check."""

import getpass, os, sys
from pathlib import Path


def configure(interactive=True):
    from colab_cli import auth
    from colab_cli.common import state
    from colab_cli.state import SettingsStore
    import keyring

    if (
        sys.platform == "darwin"
        and type(keyring.get_keyring()).__module__ != "keyring.backends.macOS"
    ):
        raise RuntimeError("Expected the macOS Keychain backend")

    def no_prompt(_):
        raise RuntimeError("Google authorization is required")

    auth.input = getpass.getpass if interactive else no_prompt
    if "WAYSTONE_CONFIG" in os.environ:
        state._settings_store = SettingsStore(
            str(Path(os.environ["WAYSTONE_CONFIG"]) / "settings.json")
        )
    return state


if __name__ == "__main__":
    from colab_cli.consumption import format_consumption_status
    from contextlib import redirect_stderr

    quiet = "--check" in sys.argv
    try:
        state = configure(not quiet)
        if quiet:
            with open(os.devnull, "w") as sink, redirect_stderr(sink):
                info = state.client.get_consumption_user_info()
        else:
            info = state.client.get_consumption_user_info()
        print(format_consumption_status(info))
    except BaseException as e:
        print("No reusable Google sign-in available.", type(e).__name__)
        raise SystemExit(1)
