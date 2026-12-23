# Privacy

The games run in your browser. Save data stays on your device, and there are no accounts, ads or tracking cookies.

## The visit counter

The start screens show how many visits there were and how many people started playing. For that, your browser sends two short messages to a small service on Cloudflare: "someone is here" and "someone started a new character". The code is in [`services/counter`](../services/counter).

**What we keep:** two numbers, visits and players.

**What we keep for at most a day:** a short scrambled value made from your network address and browser name, so the same person is not counted twice on one day. It is cut so short that many thousands of addresses share each value, so it does not tell who you are. The random key used for scrambling is replaced every day, and the values are deleted shortly after midnight UTC. Cloudflare can restore older states of the storage for up to 30 days; that is why the values are this short.

**What we never keep:** your address, your browser name, where you came from or what you do in the game. Nothing is stored on your device for counting.

**How to opt out:** turn on "Do Not Track" or "Global Privacy Control" in your browser. You will still see the numbers, but you are not counted.

GitHub (hosting) and Cloudflare (counter) technically see your address when your browser talks to them, like with any website.

## Datenschutz auf Deutsch

Wir zählen Besuche und wie viele Leute zu spielen anfangen. Dafür gibt es keine Cookies, und wir speichern keine IP-Adressen. Damit niemand am selben Tag doppelt zählt, merkt sich der Zähler einen kurzen, unkenntlich gemachten Wert aus Adresse und Browsername und löscht ihn kurz nach Mitternacht (UTC). Der Wert ist so kurz, dass viele Tausend Adressen denselben ergeben. Aus Sicherungen kann Cloudflare ältere Stände noch bis zu 30 Tage wiederherstellen. Mit „Do Not Track“ oder „Global Privacy Control“ im Browser wirst du nicht gezählt.
