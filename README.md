# Stockbook: how to use it

Stockbook tracks your Colombo Stock Exchange portfolio on this laptop. It works offline, and your data never leaves your computer.

## Opening it
Double-click **index.html** in this folder. It opens in your web browser.

- Always use the **same browser** (for example Chrome or Edge). Your data is saved inside that browser.
- Tip: once it's open, bookmark the page, or right-click index.html › Send to › Desktop (create shortcut).

## Desktop shortcut and icon
Double-click **Add desktop shortcut.cmd** in this folder. It puts a Stockbook shortcut, with the Stockbook icon, on your desktop. If you already have the shortcut, it updates it to the new icon. It doesn't touch your data.

## Updating a copy on another computer
1. Copy these files from the new version into that computer's Stockbook folder, replacing the old ones: `index.html`, `app.js`, `styles.css`, `stockbook.ico`, `stockbook-icon.png`, `Add desktop shortcut.cmd`, `README.md`.
2. Double-click **Add desktop shortcut.cmd** there.
3. Open Stockbook and press F5. Saved data stays where it is, because it lives in the browser, not in these files. (Downloading a backup first is still a good habit.)

## Stockbook on your phone
Stockbook installs on a phone as an app (icon on the home screen, full screen, works offline). A phone can't open files from your laptop, so the app files first need to be put on a free website host. This only uploads the app itself; **your portfolio data is never uploaded**, and each device keeps its own data.

**1. The app is online (done).** Your Stockbook address is **https://ujithskbj-source.github.io/stockbook/**. It is hosted free on GitHub Pages, from the repository `ujithskbj-source/stockbook`. Only the app files are there; your portfolio data never is.

**2. Install it on the phone.**
- **iPhone:** open the address in **Safari** › Share button › **Add to Home Screen**.
- **Android:** open the address in **Chrome** › ⋮ menu › **Install app** (or "Add to Home screen").

**3. Get your data onto the phone.** On the laptop, go to Settings & backup › **Download backup**. Send the file to your phone (email it to yourself, or put it in Google Drive or OneDrive). In the phone app, go to Settings & backup › **Restore from backup** and pick the file. To go the other way, do the same in reverse.

Laptop and phone don't sync automatically. Pick one as your main device, and move a fresh backup across when you switch.

**Updating the phone app:** after changing Stockbook's files, change `VERSION` in `sw.js` (for example to `stockbook-v2`), then run these in PowerShell in this folder:

```
git add -A
git commit -m "Update Stockbook"
git push
```

GitHub Pages republishes within a minute or two. The phone picks up the new version the next time it opens Stockbook while online.

## First steps
1. **Transactions › Deposit**: enter the cash you put into your CDS / broker account.
2. **Transactions › Buy**: enter each purchase from your broker's contract notes. The first time you buy a stock, add its company name and sector.
3. **Holdings**: type today's last traded price for each stock (from the CSE website or your broker app). Or use **Paste prices**, one line per stock, like `JKH 21.40` or `JKH 21.40 21.10` (last price, then previous close).
4. Record **Sells** and **Dividends** as they happen. Fees and withholding tax fill in automatically; overwrite them with the exact figures on your contract notes and WHT certificates.

Want to look around first? On the welcome screen, click **Try it with sample data**. When you're ready for your real data, go to **Settings & backup › Delete this user's data**.

## Holdings: in my hand and sold
- **In my hand:** every stock you still hold, with quantity, average and total cost, **today's close**, **yesterday's close**, the change, market value and unrealised profit or loss.
- **Sold:** every sale in full detail. For each one you see the date, quantity, when you started holding the stock and for how long, the average buy cost and total cost, sell price, sale value, sell fees, net amount received, **profit or loss** and return %, and how many shares are left. Totals and a by-stock summary are underneath. You can filter by tax year or stock, and **Export CSV** downloads it.

## Automatic prices from the CSE
- After the market closes (2:30 pm) on each trading day, a scheduled job on GitHub fetches the closing prices of every CSE company from the CSE website (www.cse.lk) and saves them in `prices.json` next to the app. It runs at about 2:50 pm, with a second try at 5:15 pm.
- Stockbook reads that file whenever you open it (on the laptop and the phone, when online) and updates your stocks' **today's close** and **yesterday's close**. Use **Check now** on Holdings to look again.
- A price you type yourself is kept until a newer CSE close arrives. Offline, the last prices are used.
- The job lives in `.github/workflows/prices.yml` and `scripts/fetch-prices.mjs`. You can see its runs under the repository's **Actions** tab, and run it by hand with **Run workflow**.
- It reads the public data the CSE website itself shows. It is not an official CSE service, so if the CSE changes its website the job may stop working. Stockbook then keeps the last prices, and you can type prices in.
- GitHub pauses scheduled jobs in a repository that has had no activity for 60 days. The job's own daily price updates count as activity, so this shouldn't happen. If it ever does, open the Actions tab and re-enable it.

## Edit, lock and delete transactions
Each row in **Transactions › Transaction history** has three buttons on the right:
- **✎ Edit:** loads the transaction back into the form above. Change what you need and click **Save changes**, or click **Cancel edit** to leave it as it was.
- **🔒 Lock:** locks the transaction. A locked transaction can't be edited or deleted, so check the figures first. It shows a "Locked" tag instead of the buttons. Only the admin can **Unlock** it.
- **✕ Delete:** removes the transaction after you confirm.

Stockbook won't save an edit or deletion that would leave a later sale selling more shares than you held at the time; it tells you which sale to fix first. Note that **Delete this user's data** and **Restore from backup** replace everything for that user, locked transactions included.

## Symbol suggestions
- Start typing a symbol **or** a company name (e.g. `JKH`, `keells`, `sampath`) in any Stock field, then pick from the list with the arrow keys and Enter, or by tapping. Stocks you own come first. On **Sell**, only stocks you hold are shown.
- Picking one fills in the full symbol, the company name and the sector. So does typing a full symbol like `DIAL` and moving on. You can still change any of them.
- Company names are always shown the CSE way, e.g. **Capital Alliance PLC**: words capitalised (not ALL CAPS or all lowercase), "of"/"and" in lowercase, abbreviations like HNB, DFCC or LOLC in capitals, and "PLC" at the end. Names you type are tidied automatically when you save.
- A stock that is not in the list, or was saved without a name: on **Holdings**, click **+ Add company name** (or **Edit**) under the symbol to set its name and sector.
- Suggestions come from a built-in list of about 110 CSE companies in `cse-companies.js`, plus every stock you have added. It is not an official list, so a company that is new, renamed or delisted may be missing or out of date. You can always type any symbol yourself.

## Sign in, users and the admin
- **First time on each device:** Stockbook asks you to create the **admin account** (your name, a username and a password). Your existing portfolio stays as it is and becomes the admin's portfolio.
- **Recovery code:** right after that, Stockbook shows a recovery code such as `ABCD-EFGH-JKLM`. Write it down. If you forget the admin password, click **Forgot the admin password?** on the sign-in screen and enter the code to set a new password. You can make a new code in **Settings › My account** (the old one then stops working).
- **The admin** (you) can do everything:
  - open any user's portfolio from the menu at the top and change anything in it
  - create users with a name, username and password
  - rename users, change their usernames, reset their passwords and delete them
  - **unlock** locked transactions
- **Other users** sign in with their own username and password. They see and change only their own portfolio, can change their own password, and can't see the other users. If a user forgets their password, the admin sets a new one in **Settings › Users**.
- **Users created before sign-in existed** (for example a second portfolio) have no username or password at first. The admin sets them in **Settings › Users**. Until then, the admin can still open that portfolio.
- **Signing out:** click **Sign out** (top right on the phone, or in the side menu). Stockbook also signs you out when you close the browser, and after 30 minutes without use. After 5 wrong passwords, sign-in waits for a short time before you can try again.
- **Each device and browser is separate.** The laptop, the phone and each Chrome profile keep their own users, passwords and data. Set up the admin account on each one.
- **How safe is it?** Passwords are never stored. Only a scrambled fingerprint of each password is kept, and it can't be turned back into the password. The password keeps other people using the same device out of your portfolio. It doesn't encrypt the data, so a technically skilled person with access to the computer could still read it. Keep your backups somewhere private too.
- **Appearance:** Light or Dark, in **Settings & backup**. It applies to every user on the device.

## Back up your data (important)
Your data lives only in this browser. Clearing browsing data, resetting the browser or switching computers will lose it.

- Go to **Settings & backup › Download backup** every week or so, and keep the file somewhere safe (a USB drive, Google Drive or OneDrive).
- To move to another computer or browser: copy this folder over, open index.html, then **Restore from backup**.

## Good to know
- **Average cost** includes buy fees. Profit on a sale uses the weighted average cost.
- **Cash** = deposits − withdrawals − purchases + sale proceeds + dividends received.
- **Value over time**: the chart records one point each day you open Stockbook, so it fills in gradually.
- **Alerts** check against the prices you enter. They appear on the Overview; no email or SMS is sent.
- **Defaults** (fee %, withholding tax %, sector limit) are in Settings. Check them against your broker's actual rates.
- **Reports & tax** follows Sri Lanka's year of assessment (1 April – 31 March). CSV files open in Excel; "Print / PDF" saves the page as a PDF. These are records, not tax advice.
- **Mistakes**: delete the transaction (× on the Transactions page) and enter it again.

## Files in this folder
- `index.html`: open this
- `app.js`: the app's logic
- `cse-companies.js`: built-in list of CSE companies for symbol suggestions
- `styles.css`: the look
- `README.md`: this guide
- `stockbook.ico`, `stockbook-icon.png`: the Stockbook icon (desktop shortcut and browser tab)
- `Add desktop shortcut.cmd`: creates or updates the desktop shortcut with the icon
- `manifest.webmanifest`, `sw.js`, `icons/`: make Stockbook installable and usable offline on a phone
- `prices.json`: the latest CSE closing prices (updated automatically)
- `.github/workflows/prices.yml`, `scripts/fetch-prices.mjs`: the daily job that updates `prices.json`
