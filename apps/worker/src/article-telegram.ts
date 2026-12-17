import { escapeTelegramHtml, env, telegramCall, telegramMessage } from "@sbgg/core";
import { prisma } from "@sbgg/db";

const BATCH_LIMIT = 5;

/**
 * Posts each article to the public Telegram channel once, when its publishedAt has passed.
 * telegramPostedAt is the ledger: a repeated run or a worker restart never posts an article twice.
 * Off unless TELEGRAM_ARTICLE_CHANNEL_ID is set and the bot is an admin of that channel.
 */
export async function postNewArticlesToChannel(now = new Date()): Promise<{ sent: number }> {
  const token = env().TELEGRAM_BOT_TOKEN;
  const channel = process.env.TELEGRAM_ARTICLE_CHANNEL_ID?.trim();
  if (!token || !channel) return { sent: 0 };
  const articles = await prisma.article.findMany({
    where: { status: "PUBLISHED", publishedAt: { lte: now }, telegramPostedAt: null },
    select: { id: true, slug: true, title: true, excerpt: true },
    orderBy: { publishedAt: "asc" },
    take: BATCH_LIMIT,
  });
  let sent = 0;
  for (const article of articles) {
    const text = `<b>${escapeTelegramHtml(article.title)}</b>\n\n${escapeTelegramHtml(article.excerpt)}`;
    const result = await telegramCall(token, "sendMessage", telegramMessage(channel, text, { url: `https://superbowl.gg/blog/${article.slug}`, label: "Read on superbowl.gg" }));
    if (!result.ok) {
      console.warn("[article-telegram] post failed; will retry on the next cycle", { slug: article.slug, error: result.description });
      break;
    }
    await prisma.article.update({ where: { id: article.id }, data: { telegramPostedAt: now } });
    sent += 1;
  }
  return { sent };
}
