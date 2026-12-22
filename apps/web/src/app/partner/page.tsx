'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Building2, CheckCircle2, Compass, Handshake, Send } from 'lucide-react';
import { SEED_STATES } from '@tripnest/shared';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

const STORAGE_KEY = 'tripnest_partner_inquiries_v1';

export default function PartnerPage() {
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<'homestay' | 'hotel' | 'operator' | 'cafe' | 'other'>('homestay');
  const [stateCode, setStateCode] = useState('WB');
  const [cityDestination, setCityDestination] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!businessName.trim() || !contactName.trim() || !email.trim() || !cityDestination.trim()) {
      setErrorMsg('Please fill in business name, your name, email, and destination.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        business_name: businessName.trim(),
        contact_name: contactName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        category,
        state_code: stateCode,
        city_destination: cityDestination.trim(),
        message: message.trim() || null,
      };

      const client = getSupabaseClient();
      let savedRemote = false;

      if (client && isSupabaseConfigured) {
        const { error } = await client.from('partner_inquiries').insert(payload);
        if (!error) {
          savedRemote = true;
        }
      }

      if (!savedRemote && typeof window !== 'undefined') {
        const existing = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
        existing.push({ ...payload, created_at: new Date().toISOString() });
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
      }

      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </Link>

      <div className="mt-4 overflow-hidden rounded-3xl bg-forest text-white shadow-sm">
        <div className="grid gap-6 p-7 sm:p-10 md:grid-cols-[1.35fr_1fr] md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-[11px] font-bold text-forest-dark">
              <Handshake className="h-3.5 w-3.5" />
              Partner With TripNest
            </span>
            <h1 className="font-display mt-3 text-3xl font-bold sm:text-4xl">
              Feature your homestay, boutique hotel, or local experience
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-sand/90">
              TripNest connects high-intent East &amp; North India travellers with authentic stays,
              cafés, and verified local operators right while they plan their itinerary and budget.
            </p>
          </div>
          <div className="space-y-3 rounded-2xl border border-white/15 bg-white/10 p-5 text-xs text-sand/90 backdrop-blur-sm">
            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
              <span><strong>Featured Stay Listings</strong> inside relevant destination guides</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
              <span><strong>Direct Enquiry Routing</strong> with zero commission during early launch</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
              <span><strong>Honest Discovery</strong> — sponsored spots are always clearly labelled</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
        {submitted ? (
          <div className="py-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="font-display mt-4 text-2xl font-bold text-forest">
              Thank you! Inquiry received.
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
              We’ve noted <strong>{businessName}</strong> in {cityDestination}. Our team reviews new
              local partners before adding them to TripNest guides.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setBusinessName('');
                  setContactName('');
                  setEmail('');
                  setPhone('');
                  setCityDestination('');
                  setMessage('');
                }}
                className="rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-forest hover:bg-sage"
              >
                Submit Another
              </button>
              <Link
                href="/destinations"
                className="rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
              >
                Explore Guides
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-forest">Partner Inquiry Form</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Open to homestays, boutique hotels, tour operators, cafés, and experience hosts.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-forest">Business / Property Name *</label>
                <input
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Mist Valley Homestay"
                  className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-bold text-forest">Your Name *</label>
                <input
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Full name"
                  className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-bold text-forest">Email Address *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@property.com"
                  className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-bold text-forest">Phone / WhatsApp (Optional)</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-forest">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
                >
                  <option value="homestay">Homestay / Cottage</option>
                  <option value="hotel">Boutique Hotel / Resort</option>
                  <option value="operator">Local Cab / Tour Operator</option>
                  <option value="cafe">Café / Local Dining</option>
                  <option value="other">Other Travel Experience</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-forest">State</label>
                  <select
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm focus:border-forest focus:outline-none"
                  >
                    {SEED_STATES.map((st) => (
                      <option key={st.stateCode} value={st.stateCode}>
                        {st.stateName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-forest">City / Spot *</label>
                  <input
                    value={cityDestination}
                    onChange={(e) => setCityDestination(e.target.value)}
                    placeholder="e.g., Pelling"
                    className="mt-1.5 w-full rounded-xl border border-line px-3 py-2.5 text-sm focus:border-forest focus:outline-none"
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-forest">Tell us about your offering</label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share typical room tariffs, capacity, website/Instagram link, or seasonal availability..."
                className="mt-1.5 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-forest focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-forest px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-forest-light disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Submitting…' : 'Submit Partnership Inquiry'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
