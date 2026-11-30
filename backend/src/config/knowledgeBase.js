/**
 * Unideals Official Platform Knowledge Base — COMPREHENSIVE EDITION
 * Covers Terms & Conditions, Privacy, Safety, Monetization, Listings, Deals,
 * Moderation, Disputes, Reviews, Boosts, Subscription Plans, Account Management,
 * Content Policies, Category Rules, Technical Support, and Step-by-Step Guides.
 *
 * VERSION: 3.0.0 — All-Inclusive Policy & Procedure Reference
 */

// ─────────────────────────────────────────────────────────────────────────────
//  TERMS & CONDITIONS
// ─────────────────────────────────────────────────────────────────────────────

export const TERMS_AND_CONDITIONS = {
  summary:
    "Unideals (Campus-Mart) is a peer-to-peer campus marketplace exclusively for verified Indian university students to buy, sell, and exchange items safely within their college community. Unideals acts as a technology intermediary under Section 79 of the Information Technology Act, 2000 and is NOT a party to any buyer-seller transaction.",
  sections: [
    {
      id: "eligibility",
      title: "1. Eligibility & Accounts",
      rules: [
        "Must be at least 18 years of age.",
        "Must be an active student enrolled at a recognized Indian college or university.",
        "Must verify student email (@college.edu / @domain.ac.in) to buy or sell.",
        "Strict one account per person policy. Duplicate or fake accounts result in permanent suspension.",
        "Alumni, faculty, school students, and non-students are not eligible.",
        "Incomplete or falsified profiles will be removed without notice.",
        "Account access is personal and non-transferable.",
      ],
    },
    {
      id: "role",
      title: "2. Platform Role & Transactions",
      rules: [
        "Unideals is a technology facilitator and intermediary connecting campus buyers and sellers under Section 79, IT Act 2000.",
        "Unideals does NOT hold funds, manage escrow, process payments, arrange delivery, or take title to any goods.",
        "All transactions, price negotiations, inspections, and handovers happen directly between the student buyer and seller.",
        "Unideals does not endorse any specific product, seller, or listing.",
        "Transactions are entirely at the risk of the participating students.",
      ],
    },
    {
      id: "prohibited_items",
      title: "3. Prohibited Items & Activities",
      rules: [
        "STRICTLY PROHIBITED: Alcohol, drugs (including recreational substances), prescription medicines, tobacco, electronic cigarettes.",
        "STRICTLY PROHIBITED: Weapons, knives, edged weapons, explosives, firearms, and any item capable of causing bodily harm.",
        "STRICTLY PROHIBITED: Counterfeit goods, stolen property, items without proof of legal ownership.",
        "STRICTLY PROHIBITED: Adult/obscene/explicit content, pornographic material.",
        "STRICTLY PROHIBITED: Academic dishonesty materials — exam leaks, unauthorized answer keys, plagiarized assignments, contract cheating services.",
        "STRICTLY PROHIBITED: Unauthorized commercial bulk reselling or dropshipping (platform is for genuine student personal sales only).",
        "STRICTLY PROHIBITED: Services, freelancing gigs, or digital-only products (platform is for physical campus goods only).",
        "STRICTLY PROHIBITED: Hazardous chemicals, flammable liquids, medical equipment beyond normal consumer use.",
        "STRICTLY PROHIBITED: Fake reviews, rating manipulation, astroturfing.",
        "BANNED ACTIVITIES: Bait-and-switch pricing, misrepresenting product condition, knowingly selling defective items without disclosure.",
        "BANNED ACTIVITIES: Harassment, abusive language, discrimination, intimidation based on caste, religion, gender, or disability.",
        "BANNED ACTIVITIES: Scraping, data harvesting, API abuse, botting, or any automated access without written permission.",
        "BANNED ACTIVITIES: Off-platform deal solicitation to avoid platform visibility.",
        "Repeated violations lead to permanent account bans and may be reported to campus administration or law enforcement.",
      ],
    },
    {
      id: "safety_payments",
      title: "4. Payments & Safety Protocols",
      rules: [
        "NEVER pay advance, token, or booking amounts online before meeting and physically inspecting the item.",
        "Always meet in public, well-lit campus locations — Central Library Gate, Main Canteen, Student Activity Center, Main Hostel Security Gate.",
        "NEVER meet in private rooms, off-campus locations, or late at night.",
        "Make payments directly via UPI (GPay/PhonePe/Paytm) or cash ONLY after verifying product condition in person.",
        "NEVER scan QR codes sent by a seller promising to 'receive' money — this is a common reversal scam.",
        "Verify payment confirmation ONLY on your own registered banking app.",
        "Unideals will never ask you to pay via a payment link, crypto, or third-party wallet.",
        "If a deal involves amounts over ₹5,000, bring a trusted friend for extra safety.",
      ],
    },
    {
      id: "listings_ownership",
      title: "5. Listings & Content Rules",
      rules: [
        "Sellers must own the item and have the legal right to sell it.",
        "Photos must be real pictures of the actual item — stock images, screenshots, or internet photos are strictly prohibited.",
        "Maximum 3 images per listing.",
        "Selling price cannot exceed the original MRP or purchase price of the item.",
        "Item condition must be disclosed accurately: Brand New, Like New, Gently Used, Well Used, or For Parts/Not Working.",
        "Usage duration must be selected honestly: Less than 1 month, 1-3 months, 3-6 months, 6-12 months, 1-2 years, or More than 2 years.",
        "Listing title must describe the actual item — no clickbait or misleading keywords.",
        "A seller's pickup address must be a verifiable campus location.",
        "Sellers must keep listings updated — mark items as 'Sold' or remove them when no longer available.",
        "Unideals reserves the right to moderate or remove misleading, fraudulent, or flagged listings at any time.",
        "Listings of items in 'For Parts/Not Working' condition must explicitly state the defect in the description.",
      ],
    },
    {
      id: "deal_workflow",
      title: "6. Deal Lifecycle & Status System",
      rules: [
        "Deals on Unideals follow a structured workflow: Negotiating → Offer Accepted → Deal Confirmed → Pickup Scheduled → Completed.",
        "NEGOTIATING: Buyer and seller are actively discussing price, condition, and meetup logistics through in-app chat.",
        "OFFER ACCEPTED: Buyer's offer price has been accepted by the seller. Meetup details to be finalized.",
        "DEAL CONFIRMED: Both parties have confirmed the deal and are preparing for the campus pickup.",
        "PICKUP SCHEDULED: The seller has set the meetup day, public campus place and optionally a time (India time).",
        "HANDOVER CODE: At the meetup the buyer checks the item, pays, then shows a 4-digit handover code from the deal card (\"Show handover code\"). The seller enters it and the deal completes in one step. Buyers must never share the code before paying or send it in chat. 5 wrong codes pause entry for 15 minutes.",
        "MARK AS DONE: If the code can't be used, either side taps \"Can't use the code? Mark as done\". The other side confirms (completes) or taps \"There's a problem\". With no reply in 48 hours it completes automatically.",
        "MISSED MEETUPS: After the meetup time both sides are asked \"Did you meet up?\". Either side can report a no-show (cancels the deal, frees the item). If nobody finishes the deal, the reservation ends about a week after the meetup.",
        "PAYMENT CONFIRMED: Older deals only — the seller confirmed payment before the handover code existed; the buyer finishes it with \"I got the item\".",
        "COMPLETED: The deal is finalized — item handed over and paid for. The listing is marked sold.",
        "CANCELLED: Either party cancelled before completion. Cancelled deals can be restarted by messaging the seller.",
        "Cancellations after a deal is confirmed may affect the user's trust score on the platform.",
        "If either side doesn't show up, the other can tap \"didn't show up\" in the deal card once the meetup time has passed. This cancels the deal and is recorded.",
      ],
    },
    {
      id: "liability_disputes",
      title: "7. Liability & Dispute Resolution",
      rules: [
        "Unideals is not liable for transaction losses, disputes, product defects, or failed meetups between students.",
        "Platform liability is capped at ₹1,000 under applicable Indian law.",
        "Users can report suspicious users or scams via the flag/report button on any product or user profile, or by emailing unideals.support@gmail.com.",
        "For any safety emergency, contact campus security or local police first before reporting to Unideals.",
        "Unideals does NOT mediate financial disputes — students must resolve payment disagreements personally or through appropriate authorities.",
        "Unideals may cooperate with law enforcement agencies or campus administration in case of reported fraud, theft, or criminal activity.",
        "Abusing the dispute/report system by filing false reports will result in account penalties.",
        "For formal complaints or legal notices, contact unideals.support@gmail.com.",
      ],
    },
    {
      id: "moderation_penalties",
      title: "8. Moderation & Account Penalties",
      rules: [
        "Content moderation is performed by the Unideals campus moderation team within 2 hours of a report being filed.",
        "First violation: Warning issued and listing removed.",
        "Second violation: Temporary account suspension (7 to 30 days depending on severity).",
        "Third violation OR any serious violation (fraud, prohibited items, harassment): Permanent account ban.",
        "Permanently banned users cannot create new accounts using the same identity, email, or device.",
        "Appeals against account suspension can be submitted via unideals.support@gmail.com with supporting evidence.",
        "Unideals reserves the right to permanently ban an account without prior warning in cases of severe violation (criminal activity, fraud).",
        "Banned users are NOT entitled to refunds for any paid subscription plans.",
      ],
    },
    {
      id: "intellectual_property",
      title: "9. Intellectual Property",
      rules: [
        "All Unideals platform content, branding, logos, UI, and codebase are the intellectual property of the Unideals team.",
        "Users retain ownership of their submitted listing content (photos, descriptions) but grant Unideals a non-exclusive license to display and index this content on the platform.",
        "Unauthorized copying, scraping, or redistribution of platform content is prohibited.",
      ],
    },
    {
      id: "governing_law",
      title: "10. Governing Law & Jurisdiction",
      rules: [
        "These Terms are governed by the laws of India.",
        "Disputes shall be subject to the exclusive jurisdiction of courts in India.",
        "The platform complies with the Information Technology Act, 2000, Digital Personal Data Protection Act (DPDP), 2023, and other applicable Indian regulations.",
        "Unideals operates as an intermediary under Section 79 of the IT Act and is not responsible for third-party content on the platform.",
      ],
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
//  SUBSCRIPTION PLANS
// ─────────────────────────────────────────────────────────────────────────────

export const SUBSCRIPTION_PLANS = {
  philosophy:
    "The Free plan provides a complete marketplace experience. Premium plans help users sell faster and gain more visibility — not lock essential features behind a paywall.",
  founderOffer:
    "🎉 Lifetime access at launch pricing for early campus members! Once the founder phase ends, pricing moves to ₹149/semester (Plus) and ₹249/semester (Premium) for new users. Existing founders keep their lifetime access forever.",
  plans: {
    free: {
      name: "Free Plan",
      price: "₹0",
      activeListings: 10,
      monthlyBoosts: 0,
      boostDuration: "N/A — purchase add-ons anytime",
      wishlistLimit: 25,
      searchPriority: "Standard",
      chatSection: "Standard",
      earlyFeatureAccess: false,
      support: "Standard Community Support",
      notes: "Free users CAN purchase boost add-ons (₹29 for 3-day, ₹49 for 7-day) anytime. No monthly or recurring fees.",
    },
    pro: {
      name: "Pro Founder Plan",
      price: "₹99 (Lifetime Founder Offer)",
      activeListings: 25,
      monthlyBoosts: "2 Boosts / month",
      boostDuration: "3 Days per boost",
      wishlistLimit: 100,
      searchPriority: "High Priority in Campus Search",
      chatSection: "Premium Chat Priority",
      earlyFeatureAccess: "Limited",
      support: "Priority Support",
      notes: "Can purchase additional boost add-ons after monthly credits are used. Ideal for regular student sellers.",
    },
    pro_plus: {
      name: "Pro+ Founder Plan",
      price: "₹199 (Lifetime Founder Offer)",
      activeListings: "Unlimited",
      monthlyBoosts: "5 Boosts / month",
      boostDuration: "7 Days per boost",
      wishlistLimit: "Unlimited",
      searchPriority: "Highest Priority (Top of Campus Search — above Pro)",
      chatSection: "Highest Priority in Premium Chats",
      earlyFeatureAccess: "Full Early Access",
      support: "Dedicated 24/7 Highest Priority Support",
      notes: "Best for power sellers, hostel shifting sales, semester-end clearance, multiple concurrent listings. Unlimited everything.",
    },
  },
  regularPricing: {
    note: "After founder phase ends, new users will be offered semester-based plans.",
    plus: { name: "Plus Plan", price: "₹149/semester" },
    premium: { name: "Premium Plan", price: "₹249/semester" },
    foundersKeepLifetime: true,
  },
  boostAddons: [
    {
      type: "3-Day Listing Boost",
      price: "₹29",
      benefit: "Boosts item to top of campus search for 3 days with 'Boosted' badge — ~3x more views",
      eligibility: "Available to ALL users including Free plan",
    },
    {
      type: "7-Day Listing Boost",
      price: "₹49",
      benefit: "Boosts item to top of campus search for 7 days with 'Boosted' badge — ~3x more views",
      eligibility: "Available to ALL users including Free plan",
    },
  ],
  boostRules: [
    "Only active, published listings can be boosted.",
    "Cannot boost the same listing more than once simultaneously — no stacking.",
    "If a listing is removed, the boost is forfeit and non-refundable.",
    "Monthly boost credits reset on the 1st of every month.",
    "Unused monthly credits do NOT carry over to the next month.",
    "Boost credits from the monthly plan are separate from purchased add-ons.",
    "If your listing sells during the boost period, the remaining boost days are non-refundable.",
  ],
  upgradePolicy: [
    "Upgrades take effect immediately after payment confirmation.",
    "Upgrading from Pro to Pro+ costs only the difference: what you already paid for Pro is credited, so you never pay more in total than buying Pro+ directly.",
    "There is no downgrade option — plan changes move forward only.",
    "Subscription payments are non-refundable once processed.",
    "Lifetime plans are tied to the account and cannot be transferred.",
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
//  PRIVACY POLICY
// ─────────────────────────────────────────────────────────────────────────────

export const PRIVACY_POLICY = {
  summary:
    "Unideals is committed to protecting user privacy in compliance with the Digital Personal Data Protection Act (DPDP), 2023, and the Information Technology Act, 2000. We collect only what is necessary to run the campus marketplace safely and effectively.",
  sections: [
    {
      id: "data_collected",
      title: "Data We Collect",
      points: [
        "Account information: Name, email address, university/college name, gender, mobile number (optional). A college ID photo only if you request a gender change; it's deleted once the request is decided.",
        "Verification data: Student email verification records, Google OAuth tokens.",
        "Listing data: Product photos, descriptions, prices, pickup addresses, condition information.",
        "Chat and message history: In-app conversations between buyers and sellers.",
        "Transaction interaction data: Wishlist saves, deal status logs, report/flag records.",
        "Usage data: Pages visited, features used, search queries, session duration (anonymous analytics).",
        "Device and technical data: Browser type, IP address (for fraud prevention and security only).",
      ],
    },
    {
      id: "data_usage",
      title: "How We Use Your Data",
      points: [
        "To verify student identity and prevent fraud.",
        "To power the marketplace: displaying listings, enabling search, and facilitating in-app chat.",
        "To send transactional notifications (new messages, deal updates, report confirmations).",
        "To enforce platform rules and investigate reported violations.",
        "To improve platform features through anonymized usage analytics.",
        "We do NOT sell, trade, or share personal data with third parties for advertising.",
        "We do NOT use your data to make automated profiling or significant legal decisions about you.",
      ],
    },
    {
      id: "data_retention",
      title: "Data Retention",
      points: [
        "Active account data is retained as long as the account is active.",
        "Upon a valid deletion request, data is permanently removed within 30 days.",
        "Certain records (fraud investigations, legal holds, law enforcement requests) may be retained for longer as required by Indian law.",
        "Anonymized, aggregated analytics data is retained indefinitely.",
      ],
    },
    {
      id: "user_rights",
      title: "Your Privacy Rights",
      points: [
        "Right to Access: Request a copy of your personal data by emailing unideals.support@gmail.com.",
        "Right to Correction: Request correction of inaccurate personal information.",
        "Right to Deletion: Request permanent deletion of your account and associated data.",
        "Right to Grievance: File a complaint with our Grievance Officer at unideals.support@gmail.com.",
        "Right to Withdraw Consent: You may withdraw consent to optional data collection at any time via Settings.",
      ],
    },
    {
      id: "third_party",
      title: "Third-Party Services",
      points: [
        "Google OAuth: Used for sign-in only. Google may store authentication tokens as per Google's own privacy policy.",
        "ImageKit: Used for image hosting and optimization. Photos uploaded to Unideals are processed via ImageKit CDN.",
        "MongoDB Atlas: Database hosting on secure cloud infrastructure.",
        "Unideals does not run targeted advertising and does not share user data with ad networks.",
      ],
    },
    {
      id: "contact_privacy",
      title: "Privacy Contact",
      points: [
        "Privacy requests and data deletion: unideals.support@gmail.com",
        "Grievance officer contact: unideals.support@gmail.com",
        "Response time: Within 72 hours for routine requests; 30 days for complete data deletion.",
      ],
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
//  REVIEW & RATING POLICY
// ─────────────────────────────────────────────────────────────────────────────

export const REVIEW_RATING_POLICY = {
  summary:
    "The Unideals review system is designed to build campus trust. Reviews must be honest, fair, and based on actual completed transactions.",
  rules: [
    "Reviews can only be submitted after a deal is marked as 'Completed' by both parties.",
    "Reviews must reflect the actual experience of the transaction — condition of item, communication quality, and meetup reliability.",
    "Abusive, defamatory, harassing, or threatening review content will be removed.",
    "Fake reviews or incentivized reviews (receiving payment/gifts to write a good review) are strictly prohibited.",
    "A single completed deal allows one review per direction — buyer can review seller and seller can review buyer.",
    "Reviews cannot be edited once submitted (submit carefully).",
    "If you believe a review about you is false, misleading, or malicious, report it via unideals.support@gmail.com for moderation review.",
    "Unideals moderators will investigate and remove reviews that clearly violate these guidelines.",
    "Attempting to coerce or threaten another student into changing their review is grounds for account suspension.",
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
//  STEP-BY-STEP GUIDES (COMPREHENSIVE)
// ─────────────────────────────────────────────────────────────────────────────

export const STEP_BY_STEP_GUIDES = [
  {
    topic: "how_to_sell",
    title: "How to List & Sell an Item on Unideals",
    steps: [
      "Step 1: Click the 'Sell' or '+' button in the navbar, or navigate to /upload.",
      "Step 2: Enter Product Title — be descriptive and accurate (e.g., 'Dell Inspiron 15 Laptop — 8GB RAM, Used 1 Year').",
      "Step 3: Select the correct Category (Electronics, Study Material, Hostel Essentials, Vehicles, etc.).",
      "Step 4: Choose the Item Condition honestly: Brand New, Like New, Gently Used, Well Used, or For Parts/Not Working.",
      "Step 5: Select Usage Duration — this helps buyers understand how long you've used the item.",
      "Step 6: Click '✨ AI Polish' next to Description to let Gemini AI auto-generate an attractive title, structured description, and tags from your rough notes.",
      "Step 7: Upload 1 to 3 clear, real photos of your actual item (front view, back/sides, any accessories/defects). No stock images.",
      "Step 8: Enter the Original Price and your Selling Price. Selling price CANNOT exceed the original price.",
      "Step 9: Toggle 'Price Negotiable' if you are open to bargaining.",
      "Step 10: Select or add a safe, public Campus Pickup Address (e.g., Library Gate, Canteen, Student Center).",
      "Step 11: Accept the Terms & Conditions and Privacy Policy checkboxes.",
      "Step 12: Click 'Preview' to review, then 'Publish Listing'. Your item is now live for all verified campus students!",
    ],
  },
  {
    topic: "how_to_buy",
    title: "How to Buy an Item & Contact a Seller",
    steps: [
      "Step 1: Use the Search bar on the homepage or browse by Category (Electronics, Vehicles, Study Material, etc.).",
      "Step 2: Apply filters — Price Range, Condition, Category — to narrow down results.",
      "Step 3: Click on any product card to view the detailed product page (/product/:id).",
      "Step 4: Review photos, description, condition, usage duration, original price, selling price, and pickup location carefully.",
      "Step 5: Click '✨ Ask AI: Fair Price & Inspection Tips' to instantly check if the price is fair and get inspection advice.",
      "Step 6: Click 'Chat with Seller' or 'Message Seller' to open direct in-app chat.",
      "Step 7: Ask about condition, working status, any defects, accessories included, and negotiate if the listing is marked Negotiable.",
      "Step 8: Agree on a public campus meetup spot (Library Gate, Canteen, Student Activity Center) and a daytime slot.",
      "Step 9: Meet the seller, inspect the item thoroughly, test electronics, check for defects.",
      "Step 10: Pay ONLY after confirming the item matches the listing — use UPI (GPay/PhonePe/Paytm) or cash at the meetup.",
    ],
  },
  {
    topic: "how_to_boost",
    title: "How to Boost a Listing to Sell Faster",
    steps: [
      "Step 1: Go to your profile menu and click 'My Listings' (/productlisted) or 'My Orders' (/myorders).",
      "Step 2: Find the active, published product you want to promote.",
      "Step 3: Click the 'Boost Listing' button on the product card.",
      "Step 4: Choose: Use your monthly subscription boost credits (Pro/Pro+), OR purchase a 3-Day add-on (₹29) or 7-Day add-on (₹49).",
      "Step 5: Confirm the boost. Your listing immediately moves to the top of campus search results with a 'Boosted' badge.",
      "Step 6: Boosted listings receive approximately 3x more views compared to standard listings.",
      "Step 7: After the boost period expires, the listing returns to standard visibility.",
      "Step 8: You can boost again using credits or by purchasing a new add-on.",
    ],
  },
  {
    topic: "how_to_upgrade",
    title: "How to Upgrade to Pro or Pro+ Subscription",
    steps: [
      "Step 1: Click on 'Subscription' in your profile menu or navigate to /subscription or /price.",
      "Step 2: Review the plan comparison table: Free, Pro (₹99 Lifetime), Pro+ (₹199 Lifetime). Already on Pro? Upgrading to Pro+ costs only the difference (₹100), because your Pro payment is credited.",
      "Step 3: Click 'Upgrade Now' on the plan you want.",
      "Step 4: Complete the secure payment process.",
      "Step 5: Instant activation! Your new plan is live immediately.",
      "Step 6: Monthly boost credits are added on the 1st of each month from activation.",
      "Step 7: Check your subscription status anytime from Profile → Subscription.",
    ],
  },
  {
    topic: "how_to_wishlist",
    title: "How to Save Products to Wishlist",
    steps: [
      "Step 1: On any product card or product detail page, click the Heart (❤️) icon.",
      "Step 2: The item is instantly saved to your personal Wishlist.",
      "Step 3: Access saved items anytime by navigating to /wishlist from your profile menu.",
      "Step 4: Click the heart again on a wishlisted item to remove it.",
      "Step 5: Free plan: 25 wishlist items. Pro plan: 100 wishlist items. Pro+ plan: Unlimited.",
      "Step 6: Contact the seller from your Wishlist page by clicking 'Chat with Seller' on any saved item.",
    ],
  },
  {
    topic: "how_to_profile_settings",
    title: "How to Edit Profile, Avatar & Campus Address",
    steps: [
      "Step 1: Click your avatar on the top right and select 'Settings' (/settings) or 'Profile' (/profile).",
      "Step 2: Update your Mobile Number (optional) or Campus. Gender is set once at sign-up; to change it, go to Settings → Profile → Gender, pick the new gender and add a photo of your college ID card for our team to review (the photo is deleted once the request is decided or cancelled, and you can cancel any time).",
      "Step 3: To change your Profile Photo, click the avatar image and upload a new one (max 2MB, JPG/PNG).",
      "Step 4: Navigate to the 'Addresses' section to add, edit, delete, or set a default Campus Pickup Address.",
      "Step 5: For address: Enter Area/Block/Hostel name, City, and Pincode. Use a recognizable public campus location.",
      "Step 6: Click 'Save Changes' after updating any information.",
      "Step 7: Security settings (password change for non-Google accounts) are available in the Security tab.",
    ],
  },
  {
    topic: "how_to_report_safety",
    title: "How to Report a Suspicious Listing or User",
    steps: [
      "Step 1: Open the suspicious product page or user profile.",
      "Step 2: Click the 'Report' or 'Flag' icon (⚑) on the product or profile.",
      "Step 3: Select the most accurate reason:",
      "  — Spam or Advertisement",
      "  — Fake or Misleading Listing",
      "  — Inappropriate Content",
      "  — Fraud or Scam",
      "  — Prohibited Item",
      "  — Duplicate Listing",
      "  — Wrong Category",
      "  — Item Already Sold or Unavailable",
      "  — Other",
      "Step 4: Add a description of the issue (optional but recommended — screenshots help).",
      "Step 5: Submit the report. The campus moderation team reviews flagged items within 2 hours.",
      "Step 6: You will receive a notification once the moderation team takes action.",
      "Step 7: For urgent safety threats, contact campus security or local police FIRST, then report to Unideals.",
      "Step 8: For emergency or persistent issues, email unideals.support@gmail.com.",
    ],
  },
  {
    topic: "how_to_use_ai",
    title: "How to Use the Unideals AI Assistant",
    steps: [
      "Step 1: Click the floating chat bubble (💬) in the bottom-right corner of any page, or visit /chat.",
      "Step 2: Ask anything in English or Hinglish.",
      "Step 3 — Find Products: 'Find cycle under ₹3000', 'Show electronics under 5000', 'trending hostel items'.",
      "Step 4 — Price Estimate: 'Estimate price for my Dell laptop used 2 years', 'How much should I sell my books for?'.",
      "Step 5 — Listing Draft: 'Help me write a listing for my power bank', 'Draft a post for my study table'.",
      "Step 6 — Inspection Tips: 'What should I check before buying a used cycle?', 'Inspection checklist for laptop'.",
      "Step 7 — Safety Guidance: 'Is advance UPI payment safe?', 'Where should I meet a stranger on campus?'.",
      "Step 8 — Platform Navigation: 'How do I boost my listing?', 'How to upgrade to Pro?', 'How to delete my account?'.",
      "Step 9 — Policy Questions: 'What items are prohibited?', 'What is the return policy?', 'What are the terms?'.",
      "Step 10: Upload an image or send a voice note — the AI will identify the item and search for it on Unideals!",
    ],
  },
  {
    topic: "how_to_deal",
    title: "How the Deal Workflow Works",
    steps: [
      "Step 1: Buyer finds a product and opens in-app chat. Status: Negotiating.",
      "Step 2: Buyer makes an offer. If seller accepts, status moves to Offer Accepted.",
      "Step 3: Both parties confirm deal details and meetup logistics. Status: Deal Confirmed.",
      "Step 4: A specific date, time, and public campus location is agreed upon. Status: Pickup Scheduled.",
      "Step 5: Buyer inspects item in person. Payment is made ONLY after inspection. Status: Payment Confirmed.",
      "Step 6: Deal marked as Completed. Both buyer and seller can now leave a review.",
      "Step 7: If either party cancels before completion, status moves to Cancelled.",
      "Step 8: Seller should mark listing as 'Sold' after deal completion so it's removed from active listings.",
    ],
  },
  {
    topic: "how_to_delete_listing",
    title: "How to Delete or Mark a Listing as Sold",
    steps: [
      "Step 1: Go to My Orders or My Listings from your profile menu.",
      "Step 2: Find the listing you want to manage.",
      "Step 3: To mark as Sold: Click 'Mark as Sold'. The listing is archived and no longer visible to buyers.",
      "Step 4: To permanently delete: Click the Delete/Remove button and confirm.",
      "Step 5: Deleted listings cannot be recovered.",
      "Step 6: If you still have the item available, you can re-list it as a new listing.",
      "Step 7: Keeping old/sold listings active misleads buyers — please update them promptly.",
    ],
  },
  {
    topic: "how_to_manage_address",
    title: "How to Add, Edit, or Delete a Campus Pickup Address",
    steps: [
      "Step 1: Go to Settings (/settings) from your profile menu.",
      "Step 2: Navigate to the 'Addresses' or 'Pickup Locations' section.",
      "Step 3: To add a new address: Click 'Add Address', fill in Area/Location, City, and Pincode.",
      "Step 4: Use a recognizable public campus spot — e.g., 'Main Library Gate', 'CSE Department Entrance', 'Hostel A Security Gate'.",
      "Step 5: To set as default: Click the 'Set as Default' toggle next to the address.",
      "Step 6: To edit: Click the edit (pencil) icon next to the address, make changes, and save.",
      "Step 7: To delete: Click the delete (trash) icon and confirm. You must always have at least one saved address to create listings.",
    ],
  },
  {
    topic: "how_to_contact_support",
    title: "How to Contact Support & File a Complaint",
    steps: [
      "Step 1: Go to the Contact page (/contact) from the menu or footer.",
      "Step 2: Fill in the Support Ticket form: Your name, email, issue category, and detailed description.",
      "Step 3: Attach screenshots, product links, or chat screenshots as evidence (strongly recommended for scam/fraud reports).",
      "Step 4: Submit the ticket. You'll receive a confirmation email with a ticket ID.",
      "Step 5: Response time: Standard support — 24-48 hours. Pro priority — 12-24 hours. Pro+ dedicated — same day.",
      "Step 6: You can also directly email unideals.support@gmail.com for urgent issues.",
      "Step 7: For account-related legal requests or formal notices: unideals.support@gmail.com.",
      "Step 8: For privacy and data deletion requests: unideals.support@gmail.com.",
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
//  FAQ SECTION LIBRARY — ALL-INCLUSIVE
// ─────────────────────────────────────────────────────────────────────────────

export const FAQ_SECTION_LIBRARY = {
  terms: {
    title: "Terms, rules, eligibility, and legal policies",
    keywords: [
      "terms", "conditions", "rules", "legal", "policy", "policies", "prohibited", "illegal", "age", "eligible", "eligibility",
      "student verification", "one account", "duplicate account", "fake account", "fair pricing", "misrepresent", "harassment",
      "banned items", "weapons", "drugs", "alcohol", "prescription medicine", "tobacco", "counterfeit", "stolen goods",
      "fraud", "scam", "liability", "dispute", "resolved", "termination", "suspended", "account ban", "code of conduct",
      "what are the rules", "what is prohibited", "can i sell", "can i buy", "safety policy", "campus safety", "report scam",
      "user conduct", "misleading listing", "refund", "escrow", "pay advance", "deposit", "prohibited goods", "fake review",
      "section 79", "it act", "intermediary", "governing law", "jurisdiction", "intellectual property", "bulk reselling",
      "dropshipping", "digital products", "services listing", "hazardous", "counterfeit goods", "academic dishonesty",
      "exam leak", "exam leaks", "bait and switch", "misrepresentation", "what can i not sell", "what is not allowed",
      "is this allowed", "are services allowed", "scraping", "api abuse", "botting", "automated access", "off platform",
      "appeal suspension", "legal notice", "criminal activity", "law enforcement", "campus administration",
    ],
    questions: [
      "What are the platform rules?",
      "Who can use Unideals?",
      "What items are strictly prohibited?",
      "Can I sell alcohol, drugs, or weapons?",
      "Is it allowed to use more than one account?",
      "What happens if I fake a product listing?",
      "What if a buyer or seller is abusive?",
      "Can I list a stolen item?",
      "What are the safety requirements for meetups?",
      "What is the platform's liability if a deal goes wrong?",
      "Do I need to pay a deposit or escrow?",
      "Can I sell exam papers or answer keys?",
      "Can I sell services or digital products?",
      "Can I do bulk commercial reselling on Unideals?",
      "What law governs Unideals?",
      "What is Unideals' legal role as an intermediary?",
      "How many times before my account gets banned?",
      "Can I appeal an account suspension?",
    ],
    answer:
      "Unideals is a student-only campus marketplace governed by Indian law (IT Act 2000, DPDP Act 2023). Users must be 18+, active Indian college students with verified student email. One account per person strictly — duplicates are permanently banned. Listings must be honest, legally owned, accurately described, and priced below original MRP. Strictly prohibited: alcohol, drugs, prescription medicines, tobacco, weapons, counterfeit goods, stolen items, adult content, exam leaks, academic cheating materials, bulk commercial reselling, digital-only products, and services. Platform activities banned: bait-and-switch, misrepresentation, harassment, scraping, off-platform deal solicitation. Unideals acts as a Section 79 IT Act intermediary — it facilitates, not participates in, transactions. Platform liability is capped at ₹1,000. Violations are penalized: warning → temporary suspension → permanent ban. Appeals go to unideals.support@gmail.com.",
  },
  privacy: {
    title: "Privacy, data handling, DPDP compliance, and account management",
    keywords: [
      "privacy", "data", "personal data", "delete account", "remove data", "cookies", "messages stored", "account deletion",
      "delete my data", "erase account", "visible info", "profile visibility", "personal information", "privacy policy",
      "who can see my details", "what data is stored", "account data", "phone number", "email visibility", "verification data",
      "delete my account", "close account", "deactivate account", "remove my profile", "data retention", "privacy request",
      "dpdp", "gdpr", "digital personal data", "data protection", "right to access", "right to deletion", "right to correction",
      "third party data", "google oauth data", "imagekit", "mongodb", "grievance", "grievance officer", "72 hours",
      "30 days deletion", "data copy", "access my data", "withdraw consent", "optional data", "anonymized data",
      "analytics data", "ad network", "advertising data", "privacy rights", "unideals.support@gmail.com", 
    ],
    questions: [
      "What data does Unideals collect?",
      "Is my phone number visible to everyone?",
      "Are my chats stored?",
      "Can I delete my account?",
      "How long do you keep my data?",
      "Can I request my data to be removed?",
      "Do you share my info with third parties?",
      "What is the DPDP Act compliance?",
      "How do I request a copy of my data?",
      "What are my privacy rights?",
      "How long does account deletion take?",
      "Who handles privacy grievances?",
    ],
    answer:
      "Unideals complies with India's Digital Personal Data Protection Act (DPDP), 2023. We collect account info, verification data, listing data, chat history, transaction interaction data, and anonymized usage analytics. Unideals AI chats are saved only for signed-in users, with phone numbers, UPI IDs and emails hidden, no photos or voice notes kept, and are deleted automatically 90 days after the last message (or sooner from Recent chats in the assistant). Guest AI chats are never saved. We do NOT sell personal data or share it with advertisers. Your rights: Access your data, correct inaccuracies, request deletion (done within 30 days), file a grievance (unideals.support@gmail.com), and withdraw consent to optional data. Google OAuth and ImageKit are used for sign-in and photo hosting respectively. Anonymized analytics are retained indefinitely. Email unideals.support@gmail.com for all privacy requests.",
  },
  subscription: {
    title: "Plans, pricing, upgrades, boosts, and billing",
    keywords: [
      "subscription", "plan", "plans", "pricing", "cost", "fee", "free", "pro", "pro+", "upgrade", "tier", "founder", "lifetime",
      "membership", "monthly fee", "annual fee", "paid plan", "boost", "boosts", "add on", "addon", "search priority", "top search",
      "why pay", "what is free plan", "what does pro include", "pro plus", "discount", "offer", "founder offer", "lifetime price",
      "launch pricing", "what is the cheapest plan", "can i upgrade later", "limit of listings", "wishlist limit", "boost credits",
      "semester plan", "plus plan", "premium plan", "after founder", "regular pricing", "new user pricing", "billing",
      "non-refundable", "subscription refund", "downgrade", "plan change", "upgrade policy", "early access", "feature access",
      "monthly credits", "unused credits", "credit rollover", "boost reset", "boost stacking", "can i stack boosts",
      "when do credits reset", "how many boosts", "boost limit", "active boost limit", "boost eligibility",
    ],
    questions: [
      "Is Unideals free to use?",
      "What is included in the free plan?",
      "What is the Pro plan?",
      "What does Pro+ include?",
      "How much is the Founder's lifetime offer?",
      "Do I pay any commission or hidden fee?",
      "What is a listing boost?",
      "How many boosts do I get per month?",
      "Can I buy additional boosts?",
      "How long does a boost last?",
      "What happens when I run out of boost credits?",
      "Is the founder offer really lifetime?",
      "Which plan is better for sellers?",
      "How do I upgrade my account?",
      "Can I get a refund on my subscription?",
      "Can I downgrade my plan?",
      "Do boost credits carry over to next month?",
      "Can I stack multiple boosts on the same listing?",
      "What is the pricing after the founder phase ends?",
      "What does early feature access mean?",
    ],
    answer:
      "Unideals has three tiers: Free (₹0), Pro (₹99 lifetime founder), Pro+ (₹199 lifetime founder). Free: 10 active listings, 25 wishlist, standard search, no monthly boosts (can buy add-ons). Pro: 25 active listings, 100 wishlist, 2 monthly 3-day boosts, high search priority, priority support. Pro+ (unlimited listings, unlimited wishlist, 5 monthly 7-day boosts, highest search priority, 24/7 dedicated support). Boost add-ons: ₹29 for 3-day, ₹49 for 7-day (available to all users). Boost rules: no stacking same listing, no credit rollover, credits reset on 1st of month, only active listings can be boosted. Subscriptions are non-refundable. No downgrade option. After founder phase, new users get semester-based plans (₹149 Plus, ₹249 Premium). Founders keep lifetime access forever.",
  },
  selling: {
    title: "Selling, listing creation, price rules, photos, and product upload",
    keywords: [
      "sell", "selling", "list item", "list product", "upload", "post product", "add product", "create listing", "publish listing",
      "how to sell", "how do i list", "upload photos", "set price", "condition", "brand new", "like new", "gently used",
      "well used", "for parts", "not working", "original price", "campus pickup", "pickup location", "selling price",
      "negotiable", "where to upload", "how to post", "create ad", "how many photos", "what can i sell", "can i sell used books",
      "price rules", "mrp", "cannot exceed", "real photos", "stock images", "photo rules", "image rules",
      "usage duration", "how long used", "listing title rules", "misleading title", "listing removed", "listing pending",
      "listing under review", "listing not visible", "listing limit", "max listings", "ai polish", "ai description",
      "gemini listing", "auto description", "listing expires", "listing duration", "listing validity", "relist",
      "mark as sold", "delete listing", "remove listing", "update listing", "edit listing", "change price",
    ],
    questions: [
      "How do I sell an item?",
      "What details are needed to list an item?",
      "How many photos can I upload?",
      "Can I upload stock photos from the internet?",
      "Can I list a price higher than the original MRP?",
      "What conditions can I list items in?",
      "How long does a listing stay active?",
      "Can I sell digital products or services?",
      "What is the AI Polish feature?",
      "How do I edit or delete a listing?",
      "Why is my listing not showing?",
      "What happens if I don't update a sold listing?",
      "Can I re-list an item?",
    ],
    answer:
      "To sell: Navigate to Upload (/upload) → Fill title, category, condition (Brand New / Like New / Gently Used / Well Used / For Parts or Not Working), usage duration, description (use AI Polish for auto-generation!), upload 1-3 REAL photos of the actual item (no stock images), set original price and selling price (selling price CANNOT exceed original price), toggle negotiable if applicable, add a public campus pickup address, accept T&C, preview, and publish. Listings stay active until manually removed or marked sold — there's no automatic expiry. Free: 10 max listings; Pro: 25; Pro+: Unlimited. Only physical campus goods can be listed — no services or digital products. Keep listings updated to avoid misleading buyers.",
  },
  buying: {
    title: "Buying, search, contact seller, inspection, and payment",
    keywords: [
      "buy", "purchase", "search", "find product", "category", "filter", "browse", "chat with seller", "message seller", "meet seller",
      "negotiation", "price negotiation", "fair price", "inspection", "what to check before buying", "product details", "product page",
      "where to buy", "how to find a deal", "how do i contact seller", "how do i inspect", "is this price fair",
      "inspection checklist", "check before buying", "test before buying", "test electronics", "test on spot",
      "what to ask seller", "ask seller", "photos request", "can i ask for video", "campus meetup",
      "best meetup place", "meetup location", "pick up spot", "where to meet seller",
    ],
    questions: [
      "How do I search for a product?",
      "How do I contact a seller?",
      "What should I inspect before paying?",
      "Can I ask for more photos or a video?",
      "Where should we meet?",
      "Is advance UPI payment safe?",
      "Can I buy without creating an account?",
      "How do I check if a price is fair?",
      "Can I negotiate the price?",
    ],
    answer:
      "Search by keyword or browse by category on the homepage. Apply price and condition filters. Open a product card to check all details. Use the AI assistant to check if the price is fair. Click 'Chat with Seller' to ask questions, negotiate, and finalize meetup details. Meet at a public, well-lit campus location during daylight. Inspect the item thoroughly — test electronics (power on, check ports, battery), check books for missing pages, test vehicles' brakes. Pay ONLY AFTER inspection via UPI (GPay/PhonePe/Paytm) or cash. Never pay advance money before seeing the item. Guest browsing is allowed, but buying and chatting require a verified student account.",
  },
  safety: {
    title: "Safety, scams, reverse QR fraud, meetup best practices, and reporting",
    keywords: [
      "safety", "safe", "scam", "fraud", "report", "flag", "fake item", "fake user", "harassment", "unsafe", "advance payment",
      "safe to pay", "is it safe", "pay in advance", "paying advance", "token amount", "upi scam", "qr code", "cash payment",
      "private location", "public campus location", "meetup safety", "seller asks for payment first",
      "reverse qr", "qr scam", "scan qr", "qr code fraud", "receive money qr", "suspicious link",
      "bank transfer", "online payment", "verify product", "suspicious listing", "blocked account", "emergency support",
      "emergency contact", "campus security", "local police", "meet safely", "bring a friend", "inform someone",
      "amounts over 5000", "large amount safety", "late night meetup", "private room meetup", "off campus meetup",
      "hostel room meetup", "trust your instincts", "walk away", "cancel deal",
    ],
    questions: [
      "How do I avoid scams?",
      "Is paying a token amount safe?",
      "What is the reverse QR code scam?",
      "Should I pay before inspecting the item?",
      "Can I meet in a hostel room or private place?",
      "What if the buyer asks me to scan a QR code?",
      "How do I report a suspicious user?",
      "What should I do in an emergency?",
      "What are red flags to watch out for?",
      "Is late night meetup safe?",
    ],
    answer:
      "Never pay before inspecting the item — not a single rupee in advance or token. NEVER scan QR codes a seller/buyer sends claiming you'll 'receive' money — this is a common reversal fraud. Always meet in public, well-lit campus areas during daylight: Library Gate, Main Canteen, Student Activity Center, Security Office. Avoid private hostel rooms, off-campus locations, and late-night meetings. For deals over ₹5,000, bring a trusted friend. Tell someone your meetup details. Red flags: pressure to pay fast, reluctance to meet on campus, suspicious QR codes, deals that seem too good to be true. Stop any deal that feels wrong and walk away. Report the user or listing using the in-app flag button. For emergencies or physical threats, contact campus security or local police FIRST, then report to Unideals via unideals.support@gmail.com.",
  },
  boosts: {
    title: "Boosting listings, boost rules, credits, and visibility",
    keywords: [
      "boost", "boosting", "promote", "featured", "highlight", "top of search", "visibility", "views", "popular", "search priority",
      "how to boost", "my listing is not getting views", "promote my product", "boost credits", "increase sales", "more views",
      "use monthly boosts", "3 day boost", "7 day boost", "why is my product not boosted", "top search", "featured listing",
      "boost expired", "boost not working", "boost stacking", "stack boosts", "boost two listings",
      "boost limit", "active boost limit", "max active boosts", "boost reset date", "when do boosts reset",
      "can free users boost", "free plan boost", "boost with free plan", "additional boost", "buy extra boost",
    ],
    questions: [
      "How do I boost a listing?",
      "What does a boost do?",
      "How long does a boost last?",
      "Can free plan users boost listings?",
      "How many boosts do I get with Pro?",
      "What is the difference between 3-day and 7-day boosts?",
      "Can I stack multiple boosts on the same listing?",
      "Do unused boost credits carry over to next month?",
      "Can I boost the same product twice?",
      "Why is my boost not working?",
      "How many active boosts can I have at once?",
    ],
    answer:
      "Boosting puts your listing at the top of campus search results with a 'Boosted' badge for ~3x more views. Boost types: Monthly plan credits (Pro: 2×3-day, Pro+: 5×7-day) OR add-on purchase (₹29/3-day, ₹49/7-day available to ALL users). Rules: Only active listings can be boosted. Cannot stack boosts on the same listing simultaneously. Monthly credits reset on the 1st of every month — unused credits do NOT carry over. After boost expires, listing returns to normal visibility. Pro+ users can have up to 3 active boosts simultaneously; Pro users: 1 at a time. The boost budget for a removed listing is forfeited. To boost: My Listings → select active product → click 'Boost Listing' → choose credit or add-on.",
  },
  profile: {
    title: "Profile, settings, avatar, address, account preferences",
    keywords: [
      "profile", "settings", "avatar", "profile photo", "name", "mobile number", "gender", "change gender", "gender change", "college id", "address", "default address",
      "campus address", "pickup address", "hostel block", "room number", "pincode", "city", "edit profile", "save changes",
      "change phone", "change email", "update address", "add address", "remove address", "set default pickup location",
      "profile picture", "dp", "display picture", "profile image", "update photo", "change avatar",
      "security settings", "change password", "password settings", "profile visibility", "account info",
    ],
    questions: [
      "How do I edit my profile?",
      "How do I change my profile photo?",
      "How do I update my name or phone number?",
      "How do I add or edit my pickup address?",
      "What is a good campus pickup address?",
      "How do I set a default address?",
      "How do I change my password?",
      "Where do I find my account settings?",
    ],
    answer:
      "Go to Settings (/settings) or Profile (/profile) from your profile menu. Update your Mobile Number (optional) and Campus. Gender is set once at sign-up; to change it, go to Settings → Profile → Gender, pick the new gender and add a photo of your college ID card for our team to review (the photo is deleted once the request is decided or cancelled, and you can cancel any time). To change your profile photo, click the avatar and upload a new image (max 2MB, JPG/PNG). Manage Campus Pickup Addresses in the Addresses section — add, edit, delete, or set default. Use a recognizable public campus location (Library Gate, Canteen, Hostel Security Gate) as your default pickup address. Security tab lets you change your password if you signed up with email (Google OAuth users manage passwords via Google). Click 'Save Changes' after any update.",
  },
  support: {
    title: "Support, contact, complaints, tickets, SLAs, and escalations",
    keywords: [
      "support", "help", "contact", "assistant", "email support", "unideals.support@gmail.com", "report issue", "bug", "problem",
      "can't log in", "technical issue", "complaint", "dispute", "chat bug", "payment issue", "feature request", "ask for help",
      "issue with listing", "seller not responding", "buyer not showing up", "need help with account",
      "ticket", "support ticket", "sla", "response time", "how long support", "when will i get a reply",
      "legal contact", "unideals.support@gmail.com", "grievance officer",  
      "formal complaint", "legal notice", "technical bug", "app not working", "website down", "login not working",
    ],
    questions: [
      "How do I contact support?",
      "How long does support take to reply?",
      "What if a buyer never shows up?",
      "How do I report a bug?",
      "What email do I use for legal matters?",
      "What if I feel threatened or unsafe?",
      "How do I file a formal complaint?",
    ],
    answer:
      "Contact support via /contact (Support Ticket form) or directly at unideals.support@gmail.com. SLAs: Free users — 24-48 hours. Pro users — 12-24 hours. Pro+ users — same day dedicated support. Include: product links, user IDs, screenshots, chat history, and incident date in your report. For privacy/data requests: unideals.support@gmail.com (72 hours). For legal matters and formal notices: unideals.support@gmail.com. For grievances: unideals.support@gmail.com. If you feel threatened or unsafe, contact campus security or local police FIRST — then report to Unideals. Moderation team reviews flagged listings/users within 2 hours.",
  },
  deals: {
    title: "Deal lifecycle, offer flow, cancellation, and completion",
    keywords: [
      "deal", "deal status", "deal flow", "offer", "offer accepted", "deal confirmed", "pickup scheduled",
      "payment confirmed", "completed deal", "cancelled deal", "negotiating", "deal stages", "deal lifecycle",
      "cancel deal", "cancel order", "buyer cancelled", "seller cancelled", "no show", "no show seller",
      "no show buyer", "deal cancellation", "restart deal", "relist after cancel", "deal not progressing",
      "trust score", "deal history", "my deals", "active deals",
    ],
    questions: [
      "What are the deal statuses?",
      "What happens if a buyer doesn't show up?",
      "What happens if a seller cancels at the last minute?",
      "Can I restart a cancelled deal?",
      "When is a deal considered complete?",
      "Does cancelling a deal affect my account?",
    ],
    answer:
      "Deal lifecycle stages: Negotiating → Offer Accepted → Deal Confirmed → Pickup Scheduled → Payment Confirmed → Completed (or Cancelled). Buyer doesn't show: Seller can cancel and relist. Seller doesn't show: Buyer can report the seller via in-app report. Repeated cancellations may affect your trust score on the platform. A deal is complete when both parties have completed the exchange and marked the deal done. After completion, both buyer and seller can leave a review. Cancelled deals can be re-initiated by messaging the seller again.",
  },
  reviews: {
    title: "Reviews, ratings, dispute reviews, and anti-fraud review policy",
    keywords: [
      "review", "reviews", "rating", "ratings", "leave review", "give review", "how to review", "review policy",
      "fake review", "fake rating", "incentivized review", "paid review", "review fraud", "review dispute",
      "bad review", "unfair review", "remove review", "appeal review", "review removal",
      "can i edit review", "review after deal", "review for seller", "review for buyer",
      "review guidelines", "abusive review", "defamatory review",
    ],
    questions: [
      "How do I leave a review?",
      "Can I edit a review after submitting?",
      "What if I receive a false or unfair review?",
      "Are fake reviews allowed?",
      "Can sellers pay someone to leave a good review?",
      "How do I report an abusive review?",
    ],
    answer:
      "Reviews can only be submitted after a deal is marked 'Completed'. Both buyer and seller can review each other (one review per completed deal per direction). Reviews must be honest and based on real transaction experience. You CANNOT edit a review after submission. Fake, incentivized, or paid reviews are strictly prohibited. Abusive or defamatory reviews will be removed by moderation. If you believe a review about you is false, report it via unideals.support@gmail.com with evidence. Attempting to coerce someone to remove or change their review is grounds for account suspension.",
  },
  returns: {
    title: "Return policy, refunds, exchanges, and dispute resolution",
    keywords: [
      "return", "refund", "return policy", "money back", "paisa wapas", "defective item", "broken item",
      "not as described", "exchange", "can i return", "refund milega", "replacement", "item kharab nikla",
      "cheated", "wrong item", "scammed", "item not as shown", "item different from photo",
      "item doesnt work", "item broken", "seller gave wrong item", "got scammed",
      "what if item is fake", "item condition wrong", "return policy campus", "no returns",
    ],
    questions: [
      "What is the return policy?",
      "Can I get a refund if the item is defective?",
      "What if the item doesn't match the listing?",
      "What if I was scammed?",
      "Can I exchange an item?",
    ],
    answer:
      "Unideals is a peer-to-peer marketplace — it does NOT process returns, refunds, or exchanges between students. This is exactly WHY we require you to inspect BEFORE paying. If item doesn't match the listing: do NOT pay — walk away. Report the seller immediately using the in-app flag/report. For serious fraud (scam, theft): contact campus security or local police first, then email unideals.support@gmail.com with full evidence. Unideals can take platform action (account suspension) against fraudulent sellers. Financial recovery must be pursued through appropriate legal channels. Prevention is key: always inspect before paying.",
  },
  ai: {
    title: "AI assistant features, capabilities, limitations, and usage",
    keywords: [
      "ai", "assistant", "chatbot", "bot", "ask ai", "gemini", "price estimate", "fair price", "listing draft", "product ideas",
      "what can you do", "how to use ai", "can you help me write a listing", "find a product", "compare products", "budget bundle",
      "inspection checklist", "tips for buying", "assistant help", "ai tool", "ai support",
      "ai limitations", "what ai cannot do", "ai scope", "off topic", "out of scope",
      "hinglish", "hindi support", "image search", "voice note", "audio message", "photo search",
      "product image", "upload image to ai",
    ],
    questions: [
      "What can the AI assistant do?",
      "Can the AI help me write a listing?",
      "Can the AI estimate a fair price?",
      "Can I upload a photo to search?",
      "Can I send a voice note?",
      "Can the AI answer in Hindi?",
      "What are the AI's limitations?",
    ],
    answer:
      "Unideals AI (powered by Google Gemini) is your campus marketplace assistant. Capabilities: 🔍 Find products by keyword, category, budget. 💰 Estimate fair selling prices. 📝 Generate listing drafts. ⚖️ Compare products. 🎒 Build budget bundles (e.g., 'hostel room setup under ₹5000'). ✅ Generate inspection checklists. 🛡️ Safety tips for meetups and payments. 📖 Platform navigation (how to sell, boost, upgrade, report). 📷 Image search — upload a photo of an item and AI finds matching listings. 🎤 Voice notes — send audio and AI transcribes and searches. 🗣️ English and Hinglish supported. Limitations: AI cannot process payments, contact sellers on your behalf, guarantee product quality, or answer questions unrelated to Unideals.",
  },
  content_rules: {
    title: "Photo rules, content standards, listing image policies",
    keywords: [
      "photo rules", "image rules", "content rules", "photo policy", "listing photos", "stock images",
      "real photos", "actual item photo", "fake photo", "internet photo", "screenshot listing",
      "max photos", "3 photos", "3 images", "how many images", "photo quality", "blurry photo",
      "photo size", "image size", "photo format", "jpg", "png", "watermark photo", "watermark image",
      "photo guidelines", "image guidelines", "acceptable photos", "photo tips",
    ],
    questions: [
      "Can I use stock images for my listing?",
      "How many photos can I upload?",
      "What size should photos be?",
      "Can I use screenshots from the internet?",
      "What photos should I take?",
    ],
    answer:
      "Photo rules: Upload 1-3 REAL, clear photos of your ACTUAL item — no stock images, internet screenshots, or photos of other people's identical items. Photos must clearly show the item's actual condition. Recommended: Photo 1 (front/main view), Photo 2 (back or alternate angle), Photo 3 (close-up of any wear, damage, or accessories). For electronics: show the screen powered on. For books: show cover, spine, and inside condition. Use natural daylight for best image quality. Listings with stock images or misleading photos may be removed by moderation.",
  },
  account_security: {
    title: "Account security, password, Google OAuth, and login issues",
    keywords: [
      "account security", "password", "forgot password", "reset password", "change password",
      "google login", "google oauth", "sign in with google", "gmail login", "social login",
      "login issue", "can't login", "locked out", "account locked", "login not working",
      "two factor", "2fa", "account hacked", "unauthorized access", "suspicious login",
      "email verification", "verify email", "resend verification", "verification email not received",
      "verification expired", "student email", "college email", "university email",
    ],
    questions: [
      "How do I reset my password?",
      "How do I sign in with Google?",
      "What if I can't log in?",
      "Is two-factor authentication available?",
      "What if my account is hacked?",
      "How do I verify my email?",
      "What if I didn't receive the verification email?",
    ],
    answer:
      "For password reset: Go to Login → Forgot Password → enter your email → check inbox (and spam) for reset link → set new password. Google OAuth users don't need a separate password — click 'Sign in with Google'. Email verification: Sign up → check inbox for verification email → click the link → all features unlocked. If verification email doesn't arrive, check spam or request a resend from the login page. For account hacking or unauthorized access, immediately contact unideals.support@gmail.com. Two-factor authentication details will be available in the Security settings once enabled.",
  },
};

const FAQ_PRIORITY = [
  "terms", "safety", "returns", "deals", "reviews", "subscription", "boosts",
  "selling", "buying", "profile", "account_security", "content_rules",
  "privacy", "support", "ai",
];

// ─────────────────────────────────────────────────────────────────────────────
//  UNKNOWN QUESTION GRACEFUL FALLBACK
// ─────────────────────────────────────────────────────────────────────────────

export const UNKNOWN_QUESTION_FALLBACK = {
  reply:
    "That's a great question! 🤔 I don't have the exact answer to this specific query in my knowledge base just yet — but don't worry, our team is continuously expanding my knowledge and I'll soon be able to answer it fully!\n\nIn the meantime, here's what you can do:\n• 📧 Email us directly at **unideals.support@gmail.com** — our team will reply within 24-48 hours.\n• 🎫 Submit a support ticket at **/contact** and a campus team member will assist you.\n• 📚 Browse our Terms & Conditions at **/termscondition** or Privacy Policy at **/privacy-policy** for official platform policies.\n\nThanks for your patience — we're always improving! 🙌",
  route: "/contact",
  suggestions: [
    "What are the platform rules?",
    "How do I sell something?",
    "Is advance UPI payment safe?",
    "Contact support",
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
//  KNOWLEDGE SNIPPET GETTER — SMART KEYWORD LOOKUP
// ─────────────────────────────────────────────────────────────────────────────

export const getKnowledgeSnippet = (query) => {
  const q = query.toLowerCase();

  for (const sectionId of FAQ_PRIORITY) {
    const section = FAQ_SECTION_LIBRARY[sectionId];
    if (!section) continue;

    const match =
      section.keywords.some((keyword) =>
        new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(q)
      ) ||
      section.questions.some((question) =>
        new RegExp(
          question.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"),
          "i"
        ).test(q)
      );

    if (match) {
      return {
        type: sectionId,
        title: section.title,
        data: {
          title: section.title,
          answer: section.answer,
          questions: section.questions,
          keywords: section.keywords,
        },
      };
    }
  }

  // Secondary regex pass — broad pattern matching
  if (/\b(term|terms|condition|conditions|policy|policies|rule|rules|legal|prohibited|ban|illegal|age|eligibility|liability|refund|escrow|section 79|governing law|intellectual property)\b/i.test(q)) {
    return { type: "terms", data: FAQ_SECTION_LIBRARY.terms };
  }
  if (/\b(safe|safety|scam|fraud|report|flag|harassment|advance payment|pay in advance|paying advance|token amount|fake item|fake user|qr code|meetup safety|unsafe|reverse qr|qr scam)\b/i.test(q)) {
    return { type: "safety", data: FAQ_SECTION_LIBRARY.safety };
  }
  if (/\b(return|refund|money back|defective|exchange|not as described|cheated|wrong item|scammed)\b/i.test(q)) {
    return { type: "returns", data: FAQ_SECTION_LIBRARY.returns };
  }
  if (/\b(deal|offer accepted|deal confirmed|pickup scheduled|payment confirmed|completed|cancelled|no show|deal status)\b/i.test(q)) {
    return { type: "deals", data: FAQ_SECTION_LIBRARY.deals };
  }
  if (/\b(review|rating|fake review|incentivized review|review dispute|appeal review|defamatory review)\b/i.test(q)) {
    return { type: "reviews", data: FAQ_SECTION_LIBRARY.reviews };
  }
  if (/\b(subscription|plan|plans|pricing|cost|fee|pro|pro\+|free|boost|founder|tier|upgrade|membership|benefits|semester plan|plus plan|premium plan)\b/i.test(q)) {
    return { type: "subscription", data: FAQ_SECTION_LIBRARY.subscription };
  }
  if (/\b(sell|list|upload|post|create listing|put item|add product|how to sell|publish|listing)\b/i.test(q)) {
    return { type: "selling", data: FAQ_SECTION_LIBRARY.selling };
  }
  if (/\b(buy|purchase|contact|chat with seller|meet seller|how to order|how to buy|search|browse|find product|fair price|comparison)\b/i.test(q)) {
    return { type: "buying", data: FAQ_SECTION_LIBRARY.buying };
  }
  if (/\b(profile|setting|settings|avatar|address|pickup|change name|update phone|edit profile)\b/i.test(q)) {
    return { type: "profile", data: FAQ_SECTION_LIBRARY.profile };
  }
  if (/\b(password|reset|forgot password|google login|oauth|verification|verify email|login issue|locked out|hacked)\b/i.test(q)) {
    return { type: "account_security", data: FAQ_SECTION_LIBRARY.account_security };
  }
  if (/\b(photo|image|photos|images|stock image|real photo|picture|content rules)\b/i.test(q)) {
    return { type: "content_rules", data: FAQ_SECTION_LIBRARY.content_rules };
  }
  if (/\b(privacy|data|personal data|delete account|remove data|cookies|dpdp|gdpr|data retention|data rights)\b/i.test(q)) {
    return { type: "privacy", data: FAQ_SECTION_LIBRARY.privacy };
  }
  if (/\b(report|scam|flag|fake|cheat|fraud|block|safety|harassment|support|contact|ticket|bug|complaint)\b/i.test(q)) {
    return { type: "support", data: FAQ_SECTION_LIBRARY.support };
  }
  if (/\b(boost|boosting|promote|featured|highlight|top search|visibility|views|popular)\b/i.test(q)) {
    return { type: "boosts", data: FAQ_SECTION_LIBRARY.boosts };
  }

  for (const guide of STEP_BY_STEP_GUIDES) {
    if (guide.topic === "how_to_sell" && /\b(sell|list|upload|post|create listing|how to sell)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_buy" && /\b(buy|purchase|contact seller|meet seller|how to buy|search|find deal)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_boost" && /\b(boost|promote|increase view|featured|how to boost|top search)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_upgrade" && /\b(upgrade|buy pro|get pro\+|membership|how to upgrade|lifetime plan|founder offer)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_wishlist" && /\b(wishlist|save|favorite|bookmark|how to save|heart)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_profile_settings" && /\b(profile|setting|settings|avatar|address|change name|update phone|how to edit|campus address)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_report_safety" && /\b(report|scam|flag|fake|cheat|fraud|block|safety|how to report)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_use_ai" && /\b(ai|chatbot|assistant|bot|features|what can you do|how to use|fair price|listing draft)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_deal" && /\b(deal|deal status|offer|deal confirmed|pickup scheduled|deal workflow)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_delete_listing" && /\b(delete listing|remove listing|mark as sold|delist|take down listing)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_manage_address" && /\b(manage address|add address|edit address|delete address|default address|pickup address management)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
    if (guide.topic === "how_to_contact_support" && /\b(contact support|file complaint|support ticket|how to contact|email support)\b/i.test(q)) {
      return { type: "guide", data: guide };
    }
  }

  return null;
};