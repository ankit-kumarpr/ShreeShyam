import ContentUnavailable from "@/components/common/ContentUnavailable";
import PageBanner from "@/components/common/PageBanner";
import RichText from "@/components/common/RichText";
import { getContent } from "@/services/server/content";
import { formatDay } from "@/utils/format";

export default async function PolicyPage({ slug, fallbackTitle }) {
  const { data } = await getContent();
  const page = data.pages[slug];
  const { email } = data.site;

  return (
    <>
      <PageBanner eyebrow="Legal" title={page?.title || fallbackTitle} subtitle={page?.updatedAt && `Last updated ${formatDay(page.updatedAt)}`} theme="forest" image="/images/banners/pantry.webp" />
      <article className="container-x py-10 sm:py-14">
        <div className="mx-auto max-w-3xl">
          {page?.body ? <RichText text={page.body} /> : <ContentUnavailable />}
          {email && <p className="mt-10 text-sm text-muted-strong">Questions? Write to <a href={`mailto:${email}`} className="font-bold text-primary hover:underline">{email}</a>.</p>}
        </div>
      </article>
    </>
  );
}
