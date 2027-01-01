// Excerpt from frontend/app/shops/[id]/page.tsx: the contact buttons on a shop page, as shown on phones.
// The rest of the page is left out, so this file does not run alone.
// Layout fixed in January 2027, after the project was delivered. This fix is not in the team repository.
//
// Before: a phone number longer than 10 characters, such as 053 000 000, took a full row,
// which left the LINE button alone on half of the next row.
// Now: two buttons share a row when their labels fit. If they do not fit, each one fills its own row.

            {/* Contact on phones: two buttons to a row when the labels fit; buttons always stretch so no row is left half empty */}
            {(() => {
              const items = [
                shop.phone && { key: "tel", href: `tel:${shop.phone}`, label: shop.phone, icon: Icon.phone, cls: "bg-[#5A3A22] text-white border-[#5A3A22]", external: false },
                lineHref && { key: "line", href: lineHref, label: "LINE", icon: ContactIcon.line, cls: "bg-[#06C755] text-white border-[#06C755]", external: true },
                facebookUrl && { key: "fb", href: facebookUrl, label: "Facebook", icon: ContactIcon.facebook, cls: "bg-white text-[#3B5998] border-[#3B5998]", external: true },
                instagramUrl && { key: "ig", href: instagramUrl, label: "Instagram", icon: ContactIcon.instagram, cls: "bg-white text-[#C13584] border-[#C13584]", external: true },
                websiteUrl && { key: "web", href: websiteUrl, label: t("เว็บไซต์", "Website"), icon: ContactIcon.website, cls: "bg-white text-[#5A3A22] border-[#5A3A22]", external: true },
              ].filter((x): x is { key: string; href: string; label: string; icon: ReactElement; cls: string; external: boolean } => Boolean(x));
              if (items.length === 0) return null;
              return (
                <div className="md:hidden">
                  <div className="flex flex-wrap gap-2">
                    {items.map((c) => (
                      <a
                        key={c.key}
                        href={c.href}
                        {...(c.external ? { target: "_blank", rel: "noreferrer" } : {})}
                        className={`grow basis-[calc(50%-0.25rem)] min-w-fit max-w-full flex items-center justify-center gap-2 border px-3 py-2.5 rounded-xl text-sm font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227] ${c.cls}`}
                      >
                        {c.icon}
                        <span className="truncate">{c.label}</span>
                      </a>
                    ))}
                  </div>
                  <p className="mt-2 text-right text-xs text-[#8B6350]">
                    {t("แนะนำโทรล่วงหน้าเพื่อจองคิว", "We recommend calling ahead to book.")}
                  </p>
                </div>
              );
            })()}
