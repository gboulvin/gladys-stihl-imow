# STIHL iMOW

Monitor and control your STIHL iMOW robotic mowers from Gladys, through the STIHL cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **STIHL iMOW** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Enter the **e-mail** and **password** of the account you use in the STIHL iMOW app, then save. The integration signs in to the STIHL cloud (internet access is required, nothing is local) and shows its connection status. The **Test the connection** button counts the mowers found. The refresh interval is one minute at the least.

The password is stored by Gladys and never written to the logs.

## Usage

Open the **Discovery** tab and add your mowers. Each mower has three features: **Battery** (%), **Mowing** (on starts mowing, off sends the mower back to its dock) and **Status** (mowing, returning, docked, charging, paused, error).

## Scenes and dashboards

- **Triggers**: _Mowing started_, _Mower back at its dock_, _Mower error_, _Battery low_ (20 % or less). Each can be filtered by mower.
- **Actions**: _Start mowing_, _Return to dock_, _Refresh the mowers_.
- **Widget** _Mowers_: battery, state and a return-to-dock button for each mower.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-stihl-imow/issues).

STIHL publishes no official API: this integration follows the one of the STIHL iMOW web app, which can change without notice.
