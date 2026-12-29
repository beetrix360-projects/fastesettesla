import Link from 'next/link'
import AdSlot from '@/components/AdSlot'
import ShareBar from '@/components/ShareBar'
import StickyAside from '@/components/StickyAside'
import { crumbsFor, getCategoryTree, getCmsPosts, type CmsListPost } from '@/lib/cms'
import PipelineVideo from './PipelineVideo'

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const imageStyle = 'display:block;max-width:100%;height:auto'

/** Fills the image placeholders while rendering. The stored HTML is never changed. */
export function withInlineImages(html: string, images: any[] = [], label = '') {
  return images.reduce((out, img) => {
    const open = `<figure data-asset-anchor="${img.anchor}">`
    const note = [label, img.caption, img.credit].filter(Boolean).map((t) => `<span style="display:block">${esc(t)}</span>`).join('')
    return out.split(`${open}</figure>`).join(`${open}<img src="${esc(img.url)}" alt="${esc(img.alt_text)}" style="${imageStyle}"><figcaption>${note}</figcaption></figure>`)
  }, html)
}

export default async function PipelineArticle({ post, mm }: { post: CmsListPost & { tagList: string[] }; mm: any }) {
  const { render = {}, media, content } = mm
  const labels = render.labels ?? {}
  const ads = mm.ad_state !== 'no_ads' && render.ad_gating?.slots_enabled === true
  const gam = render.ad_signals?.gam ?? {}
  const [tree, latest] = await Promise.all([getCategoryTree(), getCmsPosts(4)])
  const related = latest.filter((p) => p.slug !== post.slug).slice(0, 3)
  const hero = media.hero

  return (
    <article
      className="art-page"
      lang={mm.language}
      {...(ads && {
        'data-mm-monetization': gam.mm_monetization,
        'data-mm-iab-primary': gam.mm_iab_primary,
        'data-mm-iab-secondary': [gam.mm_iab_secondary].flat().filter(Boolean).join(','),
        'data-mm-garm-tier': gam.mm_garm_tier,
      })}
    >
      <nav className="crumbs wrap" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        {crumbsFor(post.cat, tree).map(([l, h]) => <span key={l}><i>&rsaquo;</i><Link href={h}>{l}</Link></span>)}
        <span><i>&rsaquo;</i><em>{post.title}</em></span>
      </nav>

      {ads && <div className="wrap"><AdSlot id="article-top-leaderboard" variant="wide" postSlug={post.slug} alt="Advertisement" hideIfEmpty /></div>}

      <div className="wrap main art-main">
        <div className="mcol">
          <h1 className="art-title">{post.title}</h1>
          <div className="art-by">
            <span>By <b>{post.author}</b></span><span className="dash">-</span><span>{post.date}</span>
          </div>
          {render.reviewer_byline && <p>{render.reviewer_byline}</p>}
          {labels.text && <p style={{ border: '1px solid currentColor', padding: '8px 12px', margin: '0 0 16px' }}>{labels.text}</p>}

          <figure style={{ margin: 0 }}>
            <img className="art-hero" src={hero.url} alt={hero.alt_text ?? post.title} />
            <figcaption>
              {[labels.image, hero.caption, hero.credit].filter(Boolean).map((t: string, i: number) => <span key={i} style={{ display: 'block' }}>{t}</span>)}
            </figcaption>
          </figure>

          {media.video && <PipelineVideo src={media.video.url} poster={media.video.poster_url} label={labels.video} />}
          {media.audio && (
            <div style={{ margin: '22px 0' }}>
              {labels.audio && <p>{labels.audio}</p>}
              <audio controls preload="none" src={media.audio.url} style={{ width: '100%' }} />
            </div>
          )}

          <div className="art-grid">
            <ShareBar className="share" />
            <div>
              {/* Shown exactly as received: no sanitiser, no trimming, no splitting */}
              <div className="art-body" dangerouslySetInnerHTML={{ __html: withInlineImages(content.bodyContent, media.inline_images, labels.image) }} />
              {content.keyTakeawaysContent !== undefined && <div className="art-body" dangerouslySetInnerHTML={{ __html: content.keyTakeawaysContent }} />}
              {content.finalThoughtsContent !== undefined && <div className="art-body" dangerouslySetInnerHTML={{ __html: content.finalThoughtsContent }} />}
              {ads && <AdSlot id="article-after-content" variant="wide" postSlug={post.slug} alt="Advertisement" className="art-inline-ad" hideIfEmpty />}
              <div className="art-clear" />
              {post.tagList.length > 0 && <div className="atags"><b>Tags:</b>{post.tagList.map((t) => <span key={t}> #{t}</span>)}</div>}
            </div>
          </div>

          {related.length > 0 && (
            <section className="arel">
              <h3><span>Related articles</span></h3>
              <div className="arel-grid">
                {related.map((r) => (
                  <div key={r.slug}>
                    <Link href={`/post/${r.slug}`} className="arel-img" style={{ backgroundImage: `url(${r.image})` }} aria-label={r.title} />
                    <h4><Link href={`/post/${r.slug}`}>{r.title}</Link></h4>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {ads && (
          <StickyAside>
            <AdSlot id="article-sidebar-box" variant="box" postSlug={post.slug} className="art-ad" alt="Advertisement" hideIfEmpty />
          </StickyAside>
        )}
      </div>
      {ads && <AdSlot id="article-sticky-footer" variant="sticky" postSlug={post.slug} alt="Advertisement" hideIfEmpty />}
    </article>
  )
}
