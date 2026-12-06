# rtl-chat

A Claude Code plugin that makes Persian (and other right-to-left) replies readable in **VS Code** and the **Claude Desktop** app:

- Paragraphs, headings and list items that contain Persian/Arabic letters are drawn **right-to-left and right-aligned**, so parentheses, periods, numbers and inline `code` land where they belong.
- Each reply sits in a **colored card**. Code blocks, tables, quotes and English-only lines keep the normal left-to-right markdown renderer.
- `Edit` and `Write` rows show a **syntax-highlighted diff** with real line numbers under a header with the file path and `+added −removed` counts.
- Colors are **configurable**: three palettes plus per-color hex overrides.

The terminal UI is left unchanged.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install rtl-chat --marketplace Alireza-reisi/claude-rtl-chat
```

or from a shell:

```
claude plugin install rtl-chat --marketplace Alireza-reisi/claude-rtl-chat
```

Answer `y` to add the marketplace, then pick the **user** scope. You'll get a screen to set the colors; the defaults are fine.

In the Desktop app (where `/plugin` doesn't run): click **+** next to the prompt box → **Plugins** → **Add marketplace** with `Alireza-reisi/claude-rtl-chat` → **Add plugin**.

## Colors

Change them anytime with `/config`; the view updates without a restart.

| Option | What it colors | Default |
|---|---|---|
| `palette` | Base set: `midnight` (dark blue), `graphite` (warm), `teal` | `midnight` |
| `cardColor` | Reply card background | from palette |
| `borderColor` | Card and diff border | from palette |
| `accentColor` | Headings, list markers, links, diff file name | from palette |
| `textColor` | Reply text | from palette |
| `codeColor` | Inline code text | from palette |
| `codeBackground` | Inline code background | from palette |

Overrides take a hex color such as `#0f1522` or `#abc`. An empty or invalid value falls back to the palette.

## Limitations

- VS Code's chat panel doesn't let plugins set text direction directly, so RTL is done with Unicode bidi isolates plus right alignment. Very long wrapped paragraphs may not align perfectly on every line.
- Links inside an RTL paragraph aren't clickable there; they're repeated as a clickable line (`↳ …`) right under the paragraph.
- The panel background and fonts come from your VS Code theme. Diff line colors come from Claude Code's own diff renderer; the palette colors the header and border.
- A successful `Edit`/`Write` row is replaced by the diff card, so VS Code's own buttons on that row aren't shown.

## Update

From a shell, then restart Claude Code (or open a new chat):

```
claude plugin marketplace update claude-rtl-chat
claude plugin update rtl-chat@claude-rtl-chat
```

## Uninstall

```
/plugin uninstall rtl-chat
```

## Development

```
claude plugin validate .
claude plugin test .
```

---

## فارسی

این پلاگین Claude Code پاسخ‌های فارسی را در **VS Code** و **اپ دسکتاپ Claude** خوانا می‌کند:

- پاراگراف‌ها، عنوان‌ها و آیتم‌های لیستی که حرف فارسی دارند **راست‌چین** نمایش داده می‌شوند؛ پرانتز، نقطه، عدد و `کد درون‌خطی` سر جای درستشان قرار می‌گیرند.
- هر پاسخ داخل یک **کارت رنگی** است. بلوک کد، جدول و متن تمام‌انگلیسی چپ‌چین می‌مانند.
- زیر ابزارهای `Edit` و `Write` یک **diff رنگی** با شمارهٔ خط واقعی و تعداد خطوط اضافه/حذف نشان داده می‌شود.
- **رنگ‌ها قابل تنظیم‌اند**: سه پالت آماده و امکان عوض کردن هر رنگ با کد hex.

ظاهر ترمینال تغییری نمی‌کند.

### نصب

در ترمینال Claude Code:

```
/plugin install rtl-chat --marketplace Alireza-reisi/claude-rtl-chat
```

سؤال اضافه کردن marketplace را با `y` تأیید کنید و scope را **user** بگذارید.

### آپدیت

در ترمینال (PowerShell یا cmd) این دو دستور را بزنید و بعد Claude Code را ری‌استارت کنید یا یک گفتگوی جدید باز کنید:

```
claude plugin marketplace update claude-rtl-chat
claude plugin update rtl-chat@claude-rtl-chat
```

### تنظیم رنگ

با دستور `/config` هر وقت خواستید رنگ‌ها را عوض کنید (جدول بالا). مقدار خالی یا نامعتبر یعنی رنگ همان پالت.

### محدودیت‌ها

- VS Code اجازهٔ تعیین مستقیم جهت متن را نمی‌دهد؛ راست‌چین با کاراکترهای کنترلی یونیکد انجام می‌شود و در پاراگراف‌های خیلی بلند ممکن است همهٔ خطوط کاملاً به راست نچسبند.
- لینک‌های داخل پاراگراف فارسی زیر همان پاراگراف به‌صورت قابل کلیک تکرار می‌شوند.
- پس‌زمینهٔ کل پنل و فونت از تم VS Code می‌آید.

## License

MIT
