# match-deck

A tiny, dependency-free, Tinder-style swipe card deck for the web.
Drag, flick or use the keyboard to like, pass or super-like – about 4 KB gzipped, no build step.

<p align="center">
  <img src="docs/demo.gif" width="390" alt="match-deck demo: cards are swiped right (like), left (nope) and up (super like), then the last swipe is undone">
</p>

## Features

- Touch, mouse and pen via Pointer Events
- Distance threshold **and** flick detection
- “Like”, “Nope” and “Super” stamps that fade in while dragging
- Undo the last swipe
- Keyboard: <kbd>←</kbd> nope, <kbd>→</kbd> like, <kbd>↑</kbd> super like, <kbd>Backspace</kbd> undo
- Screen reader announcements and `prefers-reduced-motion` support
- Works as a plain `<script>`, with CommonJS or AMD – no dependencies

## Quick start

```html
<link rel="stylesheet" href="src/match-deck.css">

<div id="deck"></div>

<script src="src/match-deck.js"></script>
<script>
  const deck = new MatchDeck(document.getElementById('deck'), {
    cards: [
      { name: 'Aurelia', age: 27, city: 'Munich', tags: ['Opera', 'Travel'], image: 'img/aurelia.jpg' },
      { name: 'Clara', age: 25, city: 'Vienna', tags: ['Jazz', 'Art'] }
    ],
    onSwipe: (card, direction) => console.log(card.name, direction) // 'left' | 'right' | 'up'
  });
</script>
```

Open [`demo/index.html`](demo/index.html) for a complete example with buttons.

## Card data

| Field   | Type            | Notes                                                        |
|---------|-----------------|--------------------------------------------------------------|
| `name`  | string          | headline of the card                                         |
| `age`   | number / string | optional                                                     |
| `city`  | string          | optional                                                     |
| `tags`  | string[]        | optional chips                                               |
| `image` | URL             | photo; without it the card shows `color` and the initial     |
| `color` | CSS background  | optional, e.g. `linear-gradient(160deg, #f6d365, #fda085)`   |

Extra fields are passed back to your callbacks untouched.

## Options

| Option      | Default   | Description                                                         |
|-------------|-----------|---------------------------------------------------------------------|
| `cards`     | `[]`      | array of card objects                                               |
| `visible`   | `3`       | cards rendered in the stack                                         |
| `threshold` | `0.32`    | share of the card width (height for up) that counts as a swipe      |
| `flick`     | `0.55`    | speed in px/ms that swipes even below the threshold                 |
| `maxRotate` | `14`      | tilt in degrees while dragging                                      |
| `superLike` | `true`    | allow swiping up                                                    |
| `keyboard`  | `true`    | arrow keys and Backspace while the deck has focus                   |
| `labels`    | English   | texts for the stamps, screen reader messages and the empty state    |
| `render`    | `null`    | `(card) => HTMLElement` to build your own card body                 |
| `onSwipe`   | `null`    | `(card, direction)`                                                 |
| `onUndo`    | `null`    | `(card)`                                                            |
| `onEmpty`   | `null`    | called when the last card is gone                                   |

## Methods

```js
deck.swipe('right');   // 'left' | 'right' | 'up'
deck.undo();           // bring back the last card
deck.add(moreCards);   // append cards
deck.current();        // card object on top, or null
deck.destroy();        // remove listeners and cards
```

The root element also fires `matchdeck:swipe`, `matchdeck:undo` and `matchdeck:empty`; `event.detail` holds the card and the direction.

## Styling

Custom properties on `.md-deck`: `--md-radius`, `--md-like`, `--md-nope`, `--md-super`, `--md-text`, `--md-shadow`.
Change the size with `width` and `aspect-ratio` on the deck element.

## Browser support

Current Chrome, Edge, Firefox and Safari 14+.

## In production

The same swipe pattern runs as **EscortMatch** on [Von Rheinstein – Escort München](https://von-rheinstein-escorts.de/escortmatch/).

## License

[MIT](LICENSE) © 2026 Red Carpet Agency
