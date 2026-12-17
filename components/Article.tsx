import Link from "next/link";
import AdSlot from "./AdSlot";
import type { ReactNode } from "react";
import StickyAside from "./StickyAside";
import FeatureSlider from "./FeatureSlider";
import Gallery from "./Gallery";
import ShareBar from "./ShareBar";
import NewsletterForm from "./NewsletterForm";
import { sq } from "./bg";
import { laShow, mercedesInterior, trendingMore, feedLead } from "@/data/posts";
import type { Post } from "@/data/posts";
import type { Article as ArticleData, Block, Teaser } from "@/data/articles";

// FIX: only http(s), mailto, same-site paths and #anchors are allowed as links.
// Anything else (javascript:, data:, vbscript:, ...) is shown as plain text instead of a clickable link.
const safeLink = (h: string) => {
  const t = h.trim();
  return /^(https?:\/\/|mailto:|\/(?![\/\\])|#)/i.test(t) ? t : null;
};

// **bold** and [text](href) inside a string
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean).map((part, i) => {
    const b = part.match(/^\*\*(.+)\*\*$/);
    if (b) return <strong key={i}>{b[1]}</strong>;
    const l = part.match(/^\[(.+)\]\((.+)\)$/);
    if (l) {
      const href = safeLink(l[2]);
      return href ? <a key={i} href={href} rel="noopener noreferrer">{l[1]}</a> : <span key={i}>{l[1]}</span>;
    }
    return part;
  });
}

function Shadow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`sbx ${className}`}><div className="sbx-in">{children}</div></div>;
}

function render(b: Block, k: number) {
  switch (b.t) {
    case "lead": return <p key={k} className="lead">{inline(b.text)}</p>;
    case "p": return <p key={k}>{inline(b.text)}</p>;
    case "h2": return <h2 key={k}>{b.text}</h2>;
    case "h3": return <h3 key={k}>{b.text}</h3>;
    case "quote":
      return (
        <Shadow key={k} className="aq">
          <blockquote><i className="qm">&ldquo;</i><p>{b.text}</p><cite>-{b.by}</cite></blockquote>
        </Shadow>
      );
    case "ol": return <ol key={k}>{b.items.map((x, i) => <li key={i}>{inline(x)}</li>)}</ol>;
    case "ul": return <ul key={k}>{b.items.map((x, i) => <li key={i}>{inline(x)}</li>)}</ul>;
    case "float":
      return (
        <figure key={k} className="afloat">
          <img src={b.src} alt={b.alt} /><figcaption>{b.caption}</figcaption>
        </figure>
      );
    case "wide":
      return (
        <figure key={k} className="awide">
          <img src={b.src} alt={b.alt} /><figcaption>{b.caption}</figcaption>
        </figure>
      );
    case "newsletter":
      return <Shadow key={k} className="anews"><h4 aria-level={3}>{b.title}</h4><NewsletterForm className="nlf nf-art" source="article" /></Shadow>;
  }
}

const embed = (v: NonNullable<ArticleData["video"]>) =>
  v.provider === "vimeo" ? `https://player.vimeo.com/video/${v.id}`
  : v.provider === "soundcloud" ? `https://w.soundcloud.com/player/?url=${encodeURIComponent(v.id)}&color=%23ff5500&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true&visual=true`
  : v.provider === "spotify" ? `https://open.spotify.com/embed/playlist/${v.id}?utm_source=generator`
  : `https://www.youtube.com/embed/${v.id}?feature=oembed`;
const ALLOW = "accelerometer; autoplay; fullscreen; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

const mustRead: Post[] = [trendingMore[1], trendingMore[2], feedLead[5]];
// the template's story-page slider has three slides: LA show, Mercedes, BMW i8
const artSlides: Post[] = [laShow, mercedesInterior, trendingMore[0]];

export default function Article({ post, a }: { post: Post; a: ArticleData }) {
  const Meta = ({ t }: { t: Teaser }) => <div className="nmeta"><b>{t.cat}</b> - {t.date}</div>;
  return (
    <div className="art-page">
      {a.gallery ? (
        <section className="vband vgal">
          <div className="wrap">
            <nav className="crumbs" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              {a.crumbs.map(([l, h]) => <span key={l}><i>&rsaquo;</i><Link href={h}>{l}</Link></span>)}
              <span><i>&rsaquo;</i><em>{post.title}</em></span>
            </nav>
            <h1>{post.title}</h1>
            <div className="art-by">
              <img className="av" src={a.avatar} alt="" />
              <span>By <b>{a.author}</b></span><span className="dash">-</span><span>{post.date}</span>
              <a className="cm" href="#comments"><i>{a.comments}</i><u>Comments</u></a>
            </div>
            <Gallery items={a.gallery} />
          </div>
        </section>
      ) : a.video && a.video.layout === "center" ? (
        <section className="vband vcenter">
          <div className="wrap">
            <nav className="crumbs" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              {a.crumbs.map(([l, h]) => <span key={l}><i>&rsaquo;</i><Link href={h}>{l}</Link></span>)}
              <span><i>&rsaquo;</i><em>{post.title}</em></span>
            </nav>
            <h1>{post.title}</h1>
            <div className="art-by">
              <img className="av" src={a.avatar} alt="" />
              <span>By <b>{a.author}</b></span><span className="dash">-</span><span>{post.date}</span>
              <a className="cm" href="#comments"><i>{a.comments}</i><u>Comments</u></a>
            </div>
            <div className="vplayer vbig">
              <iframe src={embed(a.video)} title={post.title} allow={ALLOW} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
            </div>
          </div>
        </section>
      ) : a.video && a.video.layout !== "inline" ? (
        <section className="vband">
          <div className="vcrumbs">
            <nav className="crumbs wrap" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              {a.crumbs.map(([l, h]) => <span key={l}><i>&rsaquo;</i><Link href={h}>{l}</Link></span>)}
              <span><i>&rsaquo;</i><em>{post.title}</em></span>
            </nav>
          </div>
          <div className="wrap">
            <div className="vtop">
              <div className="vplayer">
                <iframe src={embed(a.video)} title={post.title} allow={ALLOW} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
              </div>
              <div className="vinfo">
                <h1>{post.title}</h1>
                <div className="art-by">
                  <img className="av" src={a.avatar} alt="" />
                  <span>By <b>{a.author}</b></span><span className="dash">-</span><span>{post.date}</span>
                  <a className="cm" href="#comments"><i>{a.comments}</i><u>Comments</u></a>
                </div>
                <p>{a.video.excerpt}</p>
                <ShareBar className="vshare" />
              </div>
            </div>
            <div className="vstrip">
              {a.video.items.map((v) => (
                <article key={v.slug}>
                  <Link href={`/post/${v.slug}`} className="vthumb" style={{ backgroundImage: `url(${v.image})` }} aria-label={v.title}>
                    <span className="dur"><i>&#9656;</i>{v.duration}</span>
                  </Link>
                  <div className="nmeta"><b>{v.cat}</b> - {v.date}</div>
                  <h4><Link href={`/post/${v.slug}`}>{v.title}</Link></h4>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <nav className="crumbs wrap" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          {a.crumbs.map(([l, h]) => <span key={l}><i>&rsaquo;</i><Link href={h}>{l}</Link></span>)}
          <span><i>&rsaquo;</i><em>{post.title}</em></span>
        </nav>
      )}

      <div className="wrap"><AdSlot id="article-top-leaderboard" variant="wide" postSlug={post.slug} src="/images/ads/sample-728x90.png" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" /></div>

      <div className={(a.video && a.video.layout !== "inline") || a.gallery ? "wrap main art-main art-main-v" : "wrap main art-main"}>
        <article className="mcol">
          {!a.gallery && (!a.video || a.video.layout === "inline") && (
            <>
              <h1 className="art-title">{post.title}</h1>
              <div className="art-by">
                <img className="av" src={a.avatar} alt="" />
                <span>By <b>{a.author}</b></span><span className="dash">-</span><span>{post.date}</span>
                <a className="cm" href="#comments"><i>{a.comments}</i><u>Comments</u></a>
              </div>
              {a.video ? (
                <div className={a.video.box ? `vplayer art-hero vbox${a.video.provider === "soundcloud" ? " vsc" : ""}` : "vplayer art-hero"}>
                  <iframe src={embed(a.video)} title={post.title} allow={ALLOW} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
                </div>
              ) : (
                <img className="art-hero" src={a.hero} alt={a.heroAlt} />
              )}
            </>
          )}

          <div className="art-grid">
            <ShareBar className="share" />
            <div className="art-body">
              {a.body.flatMap((b, k) => {
                const out = [render(b, k)];
                // "in-article" ad: right after the 2nd paragraph of the story
                if ((b.t === "p" || b.t === "lead") && a.body.slice(0, k + 1).filter((x) => x.t === "p" || x.t === "lead").length === 2)
                  out.push(<AdSlot key="ad-in" id="article-in-content" variant="wide" postSlug={post.slug} src="/images/ads/sample-728x90.png" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" className="art-inline-ad" />);
                return out;
              })}
              <AdSlot id="article-after-content" variant="wide" postSlug={post.slug} src="/images/ads/sample-728x90.png" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" className="art-inline-ad" />
              <div className="art-clear" />
              <div className="atags"><b>Tags:</b>{a.tags.map((t) => <Link key={t} href="/#news">#{t}</Link>)}</div>
              <Shadow className="aauth">
                <div className="aauth-row">
                  <img src={a.avatar} alt={a.author} />
                  <div>
                    <div className="aauth-top"><h4 aria-level={3}><span>{a.author}</span></h4><span className="aauth-soc"><i>f</i><i>X</i><i>S</i><i>P</i></span></div>
                    <p>{a.bio}</p>
                  </div>
                </div>
              </Shadow>
            </div>
          </div>

          <nav className="apn" aria-label="More stories">
            <Link href={`/post/${a.prev.slug}`} className="prev">
              <span className="arr">&lsaquo;</span>
              <span><small>Don&rsquo;t miss it</small><h4>{a.prev.title}</h4></span>
            </Link>
            <Link href={`/post/${a.next.slug}`} className="next">
              <span><small>Up next</small><h4>{a.next.title}</h4></span>
              <span className="arr">&rsaquo;</span>
            </Link>
          </nav>

          <section className="arel">
            <h3><span>Related articles</span></h3>
            <div className="arel-grid">
              {a.related.map((r) => (
                <article key={r.slug}>
                  <Link href={`/post/${r.slug}`} className="arel-img" style={{ backgroundImage: `url(${r.image})` }} aria-label={r.title} />
                  <Meta t={r} />
                  <h4><Link href={`/post/${r.slug}`}>{r.title}</Link></h4>
                </article>
              ))}
            </div>
          </section>

          {a.commentList && (
            <section id="comments" className="acm">
              {a.commentList.map((c, i) => (
                <div className="acm-i" key={i}>
                  <img src={c.avatar} alt="" />
                  <div>
                    <div className="acm-h"><b>{c.name}</b><span>{c.date}</span><span className="acm-v"><i>Vote Up</i><i>Vote Down</i></span></div>
                    <p>{c.text}</p>
                    <div className="acm-n"><span>{c.up} Vote Up</span><span>{c.down} Vote Down</span></div>
                  </div>
                </div>
              ))}
              <p className="acm-c">Comments are closed.</p>
            </section>
          )}

        </article>

        <StickyAside>
          <AdSlot id="article-sidebar-box" variant="box" postSlug={post.slug} className="art-ad" src="/images/ad-magwp-box.jpg" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" />
          <div className="bh art-bh"><h3>Must Read</h3></div>
          <div className="art-fs"><FeatureSlider posts={artSlides} /></div>
          {mustRead.map((p) => (
            <article className="nl" key={p.slug}>
              <Link href={`/post/${p.slug}`} className="thumb" style={sq(p)} aria-label={p.title} />
              <div>
                <div className="nmeta"><b>{p.cat}</b> - {p.date}</div>
                <h4><Link href={`/post/${p.slug}`}>{p.title}</Link></h4>
              </div>
            </article>
          ))}
        </StickyAside>
      </div>
      <AdSlot id="article-sticky-footer" variant="sticky" postSlug={post.slug} src="/images/ads/sample-970x90.png" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" />
    </div>
  );
}