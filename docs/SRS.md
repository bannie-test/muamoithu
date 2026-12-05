# Software Requirements Specification (SRS)
## MuaMoiThu — Online Shopping Platform

| Item | Value |
|---|---|
| Document version | 0.1 (Draft) |
| Date | 2026-12-05 |
| Status | Draft for stakeholder review |
| Standard followed | ISO/IEC/IEEE 29148:2018 (adapted) |

### Revision History

| Version | Date | Author | Description |
|---|---|---|---|
| 0.1 | 2026-12-05 | Project team | Initial draft |

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overall Description](#2-overall-description)
3. [System Features (Functional Requirements)](#3-system-features-functional-requirements)
4. [External Interface Requirements](#4-external-interface-requirements)
5. [Non-Functional Requirements](#5-non-functional-requirements)
6. [Data Requirements](#6-data-requirements)
7. [Business Rules](#7-business-rules)
8. [Release Plan & Prioritization](#8-release-plan--prioritization)
9. [Acceptance Criteria](#9-acceptance-criteria)
10. [Appendices](#10-appendices)

---

## 1. Introduction

### 1.1 Purpose
This document specifies the functional and non-functional requirements for **MuaMoiThu** ("buy everything"), a multi-vendor online shopping platform. It is the single source of truth for product owners, designers, developers, testers and operations staff, and is the basis for design, estimation, implementation and acceptance testing.

### 1.2 Scope
MuaMoiThu is a web and mobile e-commerce marketplace where:

- **Customers** browse, search, buy and review products, pay online or by cash on delivery (COD), and track orders.
- **Sellers** (merchants) open shops, list products, manage inventory, fulfil orders and receive payouts.
- **Platform administrators** moderate content, manage categories, promotions, disputes, commissions and system configuration.

The platform includes: a customer web storefront, customer mobile apps (iOS/Android), a Seller Center (web), an Admin Console (web), a backend API, and integrations with payment gateways, shipping carriers, email/SMS/push providers and analytics.

**Out of scope (v1):** physical POS, B2B wholesale pricing/quotations, cross-border shipping, live-stream selling, cryptocurrency payments, own logistics fleet.

### 1.3 Definitions, Acronyms and Abbreviations

| Term | Definition |
|---|---|
| Customer / Buyer | End user who purchases products |
| Seller / Merchant | Business or individual that sells products through a shop on the platform |
| Admin | Platform operator staff with back-office privileges |
| SKU | Stock Keeping Unit — a specific variant of a product (e.g. red / size M) |
| SPU | Standard Product Unit — the parent product grouping SKUs |
| Order | A customer purchase; one checkout may produce several orders (one per seller) |
| Sub-order / Package | Portion of an order fulfilled by one seller and shipped as one parcel |
| COD | Cash on Delivery |
| RMA | Return Merchandise Authorization |
| GMV | Gross Merchandise Value |
| PDP / PLP | Product Detail Page / Product Listing Page |
| OTP | One-Time Password |
| RBAC | Role-Based Access Control |
| SLA | Service Level Agreement |
| PII | Personally Identifiable Information |
| MFA | Multi-Factor Authentication |

### 1.4 References
- ISO/IEC/IEEE 29148:2018 — Requirements engineering
- OWASP ASVS 4.0 (Level 2) — Application Security Verification Standard
- PCI DSS v4.0 — Payment Card Industry Data Security Standard
- WCAG 2.2 Level AA — Web Content Accessibility Guidelines
- Vietnam Decree 13/2023/ND-CP on Personal Data Protection *(applicable if operating in Vietnam)*
- Vietnam Decree 52/2013/ND-CP & 85/2021/ND-CP on E-commerce *(applicable if operating in Vietnam)*
- GDPR *(applicable if serving EU residents)*

### 1.5 Document Conventions
- Requirement IDs: `FR-<MODULE>-<NN>` (functional), `NFR-<CATEGORY>-<NN>` (non-functional), `BR-<NN>` (business rule).
- Priority (MoSCoW): **M** = Must (MVP), **S** = Should (Release 2), **C** = Could (later), **W** = Won't (this version).
- "Shall" denotes a mandatory requirement; "should" denotes a recommendation.

---

## 2. Overall Description

### 2.1 Product Perspective
MuaMoiThu is a new, self-contained system. It consists of the following components:

```
                 ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
                 │ Storefront  │ │ Mobile Apps │ │Seller Center│ │Admin Console│
                 │   (Web)     │ │ (iOS/And.)  │ │   (Web)     │ │   (Web)     │
                 └──────┬──────┘ └──────┬──────┘ └──────┬──────┘ └──────┬──────┘
                        └───────────────┴───────┬───────┴───────────────┘
                                         ┌──────▼──────┐
                                         │ API Gateway │  (auth, rate limit)
                                         └──────┬──────┘
   ┌──────────┬──────────┬──────────┬───────────┼──────────┬──────────┬──────────┬──────────┐
   │ Identity │ Catalog  │ Search   │ Cart &    │ Order    │ Payment  │ Shipping │ Notifi-  │
   │ & Users  │ & Inv.   │          │ Checkout  │ Mgmt     │ & Payout │          │ cation   │
   └──────────┴──────────┴──────────┴───────────┴──────────┴──────────┴──────────┴──────────┘
        │ Promotions │ Reviews │ Seller Mgmt │ CMS │ Support/Disputes │ Analytics/Reporting │
        └────────────┴─────────┴─────────────┴─────┴──────────────────┴─────────────────────┘
                                                │
          External: Payment gateways · Shipping carriers · Email/SMS/Push · Maps/Address · Object storage/CDN
```

### 2.2 Product Functions (Summary)
1. User registration, login (password, OTP, social), profile and address book
2. Product catalog with categories, attributes, variants, media
3. Search with filters, sorting, autocomplete and recommendations
4. Shopping cart, wishlist, multi-seller checkout
5. Payments (cards, e-wallets, bank transfer/QR, COD) and refunds
6. Order lifecycle, shipping integration and real-time tracking
7. Returns, refunds and dispute resolution
8. Promotions: vouchers, flash sales, discounts, loyalty points
9. Ratings, reviews and Q&A
10. Seller onboarding, shop management, inventory, fulfilment, finance/payouts
11. Admin: moderation, configuration, commission, user management, reporting
12. Notifications (email, SMS, push, in-app) and customer–seller chat
13. Content management (banners, landing pages, static pages)
14. Analytics dashboards for sellers and admins

### 2.3 User Classes and Characteristics

| User class | Description | Technical skill | Frequency |
|---|---|---|---|
| Guest | Unauthenticated visitor; can browse, search, add to cart | Low | High |
| Customer | Registered buyer | Low–Medium | High |
| Seller Owner | Owns a shop, full control of shop | Medium | Daily |
| Seller Staff | Sub-account with limited shop permissions (e.g. order packing) | Medium | Daily |
| Admin — Super Admin | Full platform control, manages admin accounts | High | Daily |
| Admin — Operations | Seller approval, product moderation, categories, CMS | Medium | Daily |
| Admin — Customer Support | Views orders/users, handles tickets, disputes, refunds | Medium | Daily |
| Admin — Finance | Payouts, commissions, reconciliation, invoices | Medium | Daily |
| Admin — Marketing | Promotions, vouchers, flash sales, banners | Medium | Daily |
| System / Integrations | Carriers & payment gateways calling webhooks | N/A | Continuous |

### 2.4 Operating Environment
- **Web clients:** latest 2 major versions of Chrome, Edge, Firefox, Safari; responsive from 360 px to 1920 px+.
- **Mobile apps:** iOS 16+, Android 9 (API 28)+.
- **Server:** containerized services on a public cloud (Kubernetes or managed container service), Linux.
- **Data:** relational DB (e.g. PostgreSQL), cache (e.g. Redis), search engine (e.g. OpenSearch/Elasticsearch), message broker (e.g. Kafka/RabbitMQ), object storage + CDN for media.

### 2.5 Design and Implementation Constraints
- C-01: All client–server traffic over HTTPS (TLS 1.2+).
- C-02: Card data shall never be stored on platform servers; use gateway tokenization / hosted fields (PCI DSS SAQ A-EP or lower scope).
- C-03: Public REST (or GraphQL) API versioned (`/v1/...`), documented with OpenAPI 3.
- C-04: Supported languages: Vietnamese (default) and English; i18n-ready for others.
- C-05: Default currency VND (no minor units); design shall support multi-currency storage (amount + ISO 4217 code).
- C-06: All timestamps stored in UTC; displayed in user's time zone (default Asia/Ho_Chi_Minh).
- C-07: Personal data handling must comply with applicable data-protection law (see §1.4).

### 2.6 User Documentation
- Customer Help Center (FAQ, how to buy, return policy) — CMS-managed.
- Seller Handbook and onboarding guide.
- Admin operations manual.
- Public API documentation for sellers/integrations (Release 3).

### 2.7 Assumptions and Dependencies
- A-01: The platform operates as a **marketplace** (multi-vendor); the operator may also run its own "Official Store" as a seller.
- A-02: Primary market is Vietnam; payment providers (e.g. VNPay, MoMo, ZaloPay, card gateway) and carriers (e.g. GHN, GHTK, Viettel Post, J&T) expose APIs with sandbox environments.
- A-03: Sellers are responsible for packing; carriers handle pickup and last-mile delivery.
- A-04: SMS/Email/Push providers are third-party services.
- A-05: The operator holds required e-commerce licences and registers the platform with authorities.

> **Open questions to confirm with stakeholders** are listed in [Appendix 10.3](#103-open-issues).

---

## 3. System Features (Functional Requirements)

### 3.1 Identity, Authentication & Account (AUTH)

| ID | Requirement | Priority |
|---|---|---|
| FR-AUTH-01 | The system shall allow a guest to register with email or phone number + password; the contact shall be verified by OTP/link before the account becomes active. | M |
| FR-AUTH-02 | The system shall support login with email/phone + password and passwordless login with SMS/email OTP. | M |
| FR-AUTH-03 | The system shall support social login (Google, Facebook, Apple — Apple mandatory on iOS). | S |
| FR-AUTH-04 | Passwords shall be ≥ 8 characters, include letters and digits, and be checked against a breached-password list. | M |
| FR-AUTH-05 | The system shall lock login for 15 minutes after 5 consecutive failed attempts and show CAPTCHA after 3. | M |
| FR-AUTH-06 | Users shall be able to reset password through a verified channel; reset tokens expire after 30 minutes and are single-use. | M |
| FR-AUTH-07 | Users shall be able to view and revoke active sessions/devices. | S |
| FR-AUTH-08 | Admin and Seller Owner accounts shall require MFA (TOTP or OTP). | M |
| FR-AUTH-09 | Users shall manage profile: name, avatar, gender, date of birth, phone, email (changes re-verified). | M |
| FR-AUTH-10 | Users shall manage an address book (up to 20 addresses) with province/district/ward selection and a default address. | M |
| FR-AUTH-11 | Users shall be able to request account deletion and personal-data export; deletion completes within 30 days, subject to legal retention (BR-15). | M |
| FR-AUTH-12 | Users shall manage marketing consent (email, SMS, push) independently. | M |

### 3.2 Product Catalog (CAT)

| ID | Requirement | Priority |
|---|---|---|
| FR-CAT-01 | Admins shall manage a category tree up to 4 levels; each leaf category defines its attribute set (required/optional, type, allowed values). | M |
| FR-CAT-02 | A product (SPU) shall have: title, description (rich text), brand, category, attributes, images (1–9, ≥ 500×500 px), optional video, weight & package dimensions, condition (new/used), and warranty info. | M |
| FR-CAT-03 | A product shall support up to 2 variant dimensions (e.g. colour × size), up to 100 SKUs, each with its own price, stock, SKU code, and optional image. | M |
| FR-CAT-04 | The system shall display list price and selling price; discount percentage is calculated automatically. | M |
| FR-CAT-05 | Product statuses: Draft → Pending review → Active / Rejected → Inactive / Banned / Deleted. | M |
| FR-CAT-06 | The PDP shall show: media gallery, price, variants, stock availability, shipping estimate to the user's address, seller info, ratings, reviews, Q&A, related products. | M |
| FR-CAT-07 | Sellers shall bulk create/update products via CSV/Excel template with validation report. | S |
| FR-CAT-08 | Admins shall manage brands (name, logo, authorized-seller list). | S |
| FR-CAT-09 | Products in restricted categories shall require admin approval and supporting documents. | S |
| FR-CAT-10 | Each product shall have an SEO-friendly URL slug, meta title and meta description. | M |

### 3.3 Inventory (INV)

| ID | Requirement | Priority |
|---|---|---|
| FR-INV-01 | The system shall track available, reserved and sold quantities per SKU. | M |
| FR-INV-02 | Stock shall be reserved when an order is placed and released if payment is not completed within the payment window (default 15 minutes online, configurable) or the order is cancelled. | M |
| FR-INV-03 | The system shall prevent overselling under concurrent checkouts (atomic decrement / optimistic locking). | M |
| FR-INV-04 | Sellers shall receive low-stock alerts at a configurable threshold per SKU. | S |
| FR-INV-05 | The system shall keep an inventory audit log (who, when, delta, reason). | M |
| FR-INV-06 | A SKU with zero available stock shall display "Out of stock" and offer "Notify me when available". | S |

### 3.4 Search & Discovery (SRCH)

| ID | Requirement | Priority |
|---|---|---|
| FR-SRCH-01 | Users shall search products by keyword with Vietnamese accent-insensitive matching, typo tolerance and synonyms. | M |
| FR-SRCH-02 | Search shall provide autocomplete suggestions (keywords, categories, shops) after 2 characters. | M |
| FR-SRCH-03 | Results shall be filterable by category, price range, rating, brand, location of seller, shipping options, attributes, and promotions. | M |
| FR-SRCH-04 | Results shall be sortable by relevance, newest, best-selling, price ascending/descending. | M |
| FR-SRCH-05 | PLP shall support pagination or infinite scroll (mobile) with 20–60 items per page. | M |
| FR-SRCH-06 | The system shall store and show recent searches and trending keywords. | S |
| FR-SRCH-07 | The home page and PDP shall show personalized recommendations ("Recommended for you", "Frequently bought together", "Recently viewed"). | S |
| FR-SRCH-08 | Image search (search by photo). | C |
| FR-SRCH-09 | Banned/inactive products and products from suspended shops shall never appear in results. | M |

### 3.5 Cart & Wishlist (CART)

| ID | Requirement | Priority |
|---|---|---|
| FR-CART-01 | Guests and customers shall add SKUs to cart; guest carts persist by device and merge into the account on login. | M |
| FR-CART-02 | The cart shall group items by seller and show per-item price, quantity, subtotal, and applicable shop vouchers. | M |
| FR-CART-03 | Users shall update quantity (bounded by stock and per-order limits), remove items, and select which items to check out. | M |
| FR-CART-04 | The cart shall reflect real-time price/stock changes and clearly flag items that changed or became unavailable. | M |
| FR-CART-05 | Maximum 200 line items per cart. | M |
| FR-CART-06 | Customers shall add products to a wishlist and be notified of price drops. | S |

### 3.6 Checkout (CHK)

| ID | Requirement | Priority |
|---|---|---|
| FR-CHK-01 | Checkout shall require login (guest checkout with phone OTP is Should). | M |
| FR-CHK-02 | Checkout shall show: delivery address, items grouped by seller, shipping method & fee per seller, vouchers (platform, shop, shipping), loyalty points, payment method, and an itemized total. | M |
| FR-CHK-03 | Shipping fee and estimated delivery date shall be calculated via carrier APIs (or rate tables as fallback) based on weight, dimensions, origin and destination. | M |
| FR-CHK-04 | One checkout shall create one parent order and one sub-order per seller. | M |
| FR-CHK-05 | The system shall re-validate price, stock, voucher eligibility and address before placing the order; any change shall be shown for user confirmation. | M |
| FR-CHK-06 | Placing an order shall be idempotent (idempotency key) to prevent duplicate orders on retry/double-click. | M |
| FR-CHK-07 | Users shall be able to request a VAT/e-invoice by entering company name, tax code, and address. | S |
| FR-CHK-08 | The user shall add an optional note to each seller. | M |
| FR-CHK-09 | "Buy Now" shall bypass the cart for a single SKU. | M |

### 3.7 Payment (PAY)

| ID | Requirement | Priority |
|---|---|---|
| FR-PAY-01 | Supported payment methods (v1): COD, domestic ATM card / internet banking via gateway, international cards (Visa/Mastercard/JCB), e-wallets (e.g. MoMo, ZaloPay), VietQR bank transfer. | M |
| FR-PAY-02 | Card data shall be entered only in the gateway's hosted page / SDK; the platform stores only tokens and masked numbers. | M |
| FR-PAY-03 | Payment status shall be confirmed via signed server-to-server webhook/IPN, verified for signature and amount; client redirects alone shall not confirm payment. | M |
| FR-PAY-04 | Unpaid online orders shall auto-cancel after the payment window and release stock. | M |
| FR-PAY-05 | Customers shall save tokenized cards for one-click payment. | S |
| FR-PAY-06 | The system shall support full and partial refunds back to the original method; COD refunds go to a platform wallet or bank account. | M |
| FR-PAY-07 | A daily automated reconciliation shall compare gateway settlement reports with platform transactions and flag mismatches. | M |
| FR-PAY-08 | COD eligibility shall be restricted by configurable rules (max order value, customer's COD-refusal history, region). | S |
| FR-PAY-09 | Platform wallet (store credit) for refunds and cash-back. | S |
| FR-PAY-10 | Buy Now Pay Later / installment via partners. | C |

### 3.8 Order Management (ORD)

| ID | Requirement | Priority |
|---|---|---|
| FR-ORD-01 | Sub-order statuses shall follow the state machine in [Appendix 10.1](#101-order-state-machine). | M |
| FR-ORD-02 | Customers shall view order history with filters by status and see order detail, payment info, shipment tracking timeline and invoices. | M |
| FR-ORD-03 | Customers shall cancel an order before the seller confirms it; after confirmation, cancellation requires seller approval; after handover to carrier, cancellation is not allowed. | M |
| FR-ORD-04 | Sellers shall confirm orders within the SLA (default 24 h for confirm, 48 h for handover to carrier); breaches auto-cancel and count against seller performance. | M |
| FR-ORD-05 | Customers shall confirm receipt; if not, the order auto-completes N days after delivery (default 3 days). | M |
| FR-ORD-06 | Every status change shall be recorded with timestamp, actor and reason. | M |
| FR-ORD-07 | Customers shall "Buy again" from a previous order. | S |
| FR-ORD-08 | Admin Support shall view any order and perform privileged actions (force cancel, mark lost, issue refund) with mandatory reason. | M |

### 3.9 Shipping & Fulfilment (SHIP)

| ID | Requirement | Priority |
|---|---|---|
| FR-SHIP-01 | The system shall integrate with at least 2 carriers for rate quotes, shipment creation, label printing, pickup scheduling, tracking and COD collection. | M |
| FR-SHIP-02 | Sellers shall configure pickup address(es) and enabled carriers/services (standard, express, same-day). | M |
| FR-SHIP-03 | On seller "Ready to ship", the system shall create the shipment with the carrier and produce a printable label (A6/A5 PDF) with tracking number and barcode. | M |
| FR-SHIP-04 | Tracking status updates shall be received by carrier webhooks (polling fallback) and mapped to platform statuses. | M |
| FR-SHIP-05 | Failed deliveries shall trigger customer notification and allow re-delivery scheduling; after N failed attempts (carrier rule) the parcel is returned to seller. | M |
| FR-SHIP-06 | Batch label printing and bulk "Ready to ship" for sellers. | S |
| FR-SHIP-07 | Free-shipping programs subsidized by platform/seller per configured rules. | S |

### 3.10 Returns, Refunds & Disputes (RMA)

| ID | Requirement | Priority |
|---|---|---|
| FR-RMA-01 | Customers shall request return/refund within the return window (default 7 days after delivery; category-configurable) with reason, description and photo/video evidence. | M |
| FR-RMA-02 | Request types: refund only (not received / missing items), return & refund. | M |
| FR-RMA-03 | Sellers shall respond within 48 h (accept / reject with reason / propose partial refund); no response → auto-accept. | M |
| FR-RMA-04 | If the seller rejects, the customer may escalate to a dispute handled by Admin Support, whose decision is final. | M |
| FR-RMA-05 | Return shipping shall be arranged through the carrier integration; refund is triggered when the seller confirms receipt or after the inspection window (default 3 days). | M |
| FR-RMA-06 | Refunds shall be processed to the original payment method within the SLA (BR-10). | M |
| FR-RMA-07 | Seller payout for a sub-order shall be withheld while an RMA/dispute is open. | M |

### 3.11 Promotions & Loyalty (PROMO)

| ID | Requirement | Priority |
|---|---|---|
| FR-PROMO-01 | Admin Marketing shall create platform vouchers; sellers shall create shop vouchers. Types: fixed amount, percentage with cap, free shipping. | M |
| FR-PROMO-02 | Voucher conditions: min order value, valid period, total quantity, per-user limit, eligible categories/products/shops, user segment (new users, etc.), payment method. | M |
| FR-PROMO-03 | Stacking rule: at most 1 platform voucher + 1 shop voucher per shop + 1 shipping voucher per checkout (configurable). | M |
| FR-PROMO-04 | Sellers shall run product discount campaigns (time-boxed price reduction). | M |
| FR-PROMO-05 | Flash sales: admin defines time slots; sellers nominate products with limited quantity; system enforces per-user purchase limit and high-concurrency stock. | S |
| FR-PROMO-06 | Bundle deals (buy X get Y, buy 2 get 10 % off). | S |
| FR-PROMO-07 | Loyalty points earned on completed orders and redeemable at checkout; points expire after 12 months. | C |
| FR-PROMO-08 | Referral program with rewards for referrer and referee. | C |
| FR-PROMO-09 | Voucher budgets shall be tracked; the system stops redemption when budget or quantity is exhausted (no over-redemption under concurrency). | M |

### 3.12 Reviews & Q&A (REV)

| ID | Requirement | Priority |
|---|---|---|
| FR-REV-01 | Only customers with a completed order for the product may review it, once per purchased SKU, within 30 days of completion. | M |
| FR-REV-02 | A review consists of a 1–5 star rating, optional text (≤ 2,000 chars), up to 6 images and 1 video. | M |
| FR-REV-03 | Customers may edit a review once within 30 days. | S |
| FR-REV-04 | Sellers may publicly reply once to each review. | M |
| FR-REV-05 | Reviews shall pass automated moderation (profanity, PII, spam) and may be reported by users for admin review. | M |
| FR-REV-06 | PDP shall show average rating, rating distribution, and filters (with photos, by stars). | M |
| FR-REV-07 | Users may ask public questions on a PDP; seller or other buyers may answer. | C |

### 3.13 Seller Management & Seller Center (SELL)

| ID | Requirement | Priority |
|---|---|---|
| FR-SELL-01 | Seller registration shall collect: shop name, business type (individual/household/company), legal name, tax code, ID or business licence documents, pickup address, bank account. | M |
| FR-SELL-02 | Admin Operations shall review (approve / reject / request info) seller applications; KYC SLA 2 business days. | M |
| FR-SELL-03 | Shop profile: logo, banner, description, policies, shop categories, business hours/vacation mode (hides products from purchase). | M |
| FR-SELL-04 | Seller Center shall provide: dashboard (sales, orders to process, alerts), product management, inventory, orders, returns, vouchers/campaigns, reviews, chat, finance, and reports. | M |
| FR-SELL-05 | Seller Owner shall create staff sub-accounts with role-based permissions (products, orders, finance, marketing, chat). | S |
| FR-SELL-06 | Seller performance metrics: cancellation rate, late shipment rate, response rate, rating; thresholds trigger warnings, penalty points or suspension. | S |
| FR-SELL-07 | Seller API (REST + webhooks) for ERP/OMS integration with API keys and scopes. | C |
| FR-SELL-08 | Shop decoration (custom shop home page layout). | C |

### 3.14 Finance, Commission & Payout (FIN)

| ID | Requirement | Priority |
|---|---|---|
| FR-FIN-01 | Commission shall be configurable per category (percentage), with optional seller-specific overrides and effective dates. | M |
| FR-FIN-02 | For each completed sub-order the system shall compute: seller revenue = item price − seller-funded discounts − commission − payment fee − other fees (+/− shipping adjustments), stored as immutable ledger entries. | M |
| FR-FIN-03 | Funds become "available" after order completion + holding period (default 7 days) and no open RMA. | M |
| FR-FIN-04 | Payouts shall run on a configurable schedule (default weekly) to the verified bank account; sellers may also request manual withdrawal above a minimum amount. | M |
| FR-FIN-05 | Sellers shall view a transaction ledger, payout history and downloadable statements (CSV/PDF). | M |
| FR-FIN-06 | Admin Finance shall approve/hold payouts, view reconciliation reports and adjust balances with mandatory reason (double-entry, audited). | M |
| FR-FIN-07 | The system shall issue e-invoices for platform fees to sellers via an e-invoice provider. | S |

### 3.15 Notifications & Communication (NOTI)

| ID | Requirement | Priority |
|---|---|---|
| FR-NOTI-01 | Transactional notifications shall be sent for: registration, OTP, order placed, payment success/failure, order confirmed/shipped/delivered/cancelled, RMA updates, refund, payout, security alerts. | M |
| FR-NOTI-02 | Channels: in-app notification center, push (FCM/APNs), email, SMS (OTP & critical only). | M |
| FR-NOTI-03 | Templates shall be admin-managed, multilingual, with variables. | S |
| FR-NOTI-04 | Marketing notifications shall respect consent and quiet hours (default 21:00–08:00). | M |
| FR-NOTI-05 | Real-time chat between customer and seller with text, images, product/order cards; read receipts; chat history retained 12 months. | S |
| FR-NOTI-06 | Chat shall auto-mask phone numbers/external links and support reporting abuse. | S |
| FR-NOTI-07 | Customer support ticketing (customer ↔ platform) with categories, attachments and status. | S |

### 3.16 Content Management (CMS)

| ID | Requirement | Priority |
|---|---|---|
| FR-CMS-01 | Admin shall manage home page banners/carousels, category banners and pop-ups with schedule and targeting (platform: web/app). | M |
| FR-CMS-02 | Admin shall manage static pages: About, Terms of Service, Privacy Policy, Return Policy, Help Center articles. | M |
| FR-CMS-03 | Campaign landing pages built from reusable blocks (banner, product grid, voucher block, countdown). | S |

### 3.17 Administration (ADM)

| ID | Requirement | Priority |
|---|---|---|
| FR-ADM-01 | Admin accounts shall be managed by Super Admin with RBAC roles (see §2.3) and fine-grained permissions. | M |
| FR-ADM-02 | Admins shall search and view users, sellers, products and orders; suspend/ban users and shops with reason and notification. | M |
| FR-ADM-03 | Product moderation queue: approve/reject with reason templates; automated pre-screening for prohibited keywords and images. | M |
| FR-ADM-04 | System configuration: payment windows, SLAs, return windows, commission, holding period, COD rules, feature flags. | M |
| FR-ADM-05 | All admin actions shall be written to an immutable audit log searchable by actor, entity, action and date. | M |
| FR-ADM-06 | Admin access to customer PII shall be masked by default and unmasked only with permission, logged. | M |
| FR-ADM-07 | Fraud management: rules (velocity, multiple accounts per device, voucher abuse) with review queue and block lists. | S |

### 3.18 Reporting & Analytics (RPT)

| ID | Requirement | Priority |
|---|---|---|
| FR-RPT-01 | Admin dashboard: GMV, net revenue, orders, AOV, conversion rate, new users, active sellers, cancellation & return rates — by day/week/month, category, channel. | M |
| FR-RPT-02 | Seller dashboard: sales, orders, visitors, conversion, top products, performance metrics. | M |
| FR-RPT-03 | Reports exportable to CSV/Excel; large exports run asynchronously and are delivered as a download link. | M |
| FR-RPT-04 | Event tracking (page view, search, add to cart, checkout steps, purchase) to an analytics pipeline for funnel analysis. | S |
| FR-RPT-05 | Data shall be available in reports within 15 minutes (near-real-time) for operational dashboards; T+1 for financial reports. | S |

---

## 4. External Interface Requirements

### 4.1 User Interfaces
- UI-01: Responsive storefront, mobile-first, consistent design system across Web, Seller Center and Admin.
- UI-02: Core customer pages: Home, Category/PLP, Search results, PDP, Cart, Checkout, Payment result, Order list/detail, Account, Shop page, Help Center.
- UI-03: Every form shall show inline validation and clear error messages in the user's language.
- UI-04: Loading states (skeletons) shall be shown for operations > 300 ms; destructive actions require confirmation.
- UI-05: Accessibility: WCAG 2.2 AA (contrast, keyboard navigation, alt text, screen-reader labels).

### 4.2 Hardware Interfaces
- HW-01: Seller Center supports thermal label printers (A6/A7) via browser printing of PDF labels.
- HW-02: Mobile apps use camera (product/review photos, QR scanning) and GPS (address suggestion) with user permission.

### 4.3 Software / Third-Party Interfaces

| ID | System | Purpose | Protocol |
|---|---|---|---|
| SI-01 | Payment gateways (e.g. VNPay, MoMo, ZaloPay, card acquirer) | Payment, refund, tokenization, settlement files | HTTPS REST + signed webhooks (HMAC/RSA) |
| SI-02 | Shipping carriers (e.g. GHN, GHTK, Viettel Post, J&T) | Rates, shipment creation, labels, tracking, COD | HTTPS REST + webhooks |
| SI-03 | SMS gateway / Zalo ZNS | OTP & transactional messages | HTTPS REST |
| SI-04 | Email service (e.g. SES, SendGrid) | Transactional & marketing email | SMTP/REST |
| SI-05 | Push (FCM, APNs) | Mobile/web push | HTTPS |
| SI-06 | Social identity (Google, Facebook, Apple) | Social login | OAuth 2.0 / OIDC |
| SI-07 | E-invoice provider | VAT e-invoices | HTTPS REST |
| SI-08 | Object storage + CDN | Images/video, image resizing | S3-compatible API |
| SI-09 | Address master data | Province/district/ward lists | Internal dataset, periodically synced |
| SI-10 | Analytics / tag manager | Product analytics | JS/SDK |

### 4.4 Communication Interfaces
- CI-01: HTTPS only, HSTS enabled; HTTP/2 or HTTP/3 where available.
- CI-02: Real-time features (chat, notifications) via WebSocket with fallback to long polling.
- CI-03: Inbound webhooks shall be authenticated (signature verification + IP allow-list where provided), idempotent and replay-protected.
- CI-04: Internal asynchronous communication via message broker with at-least-once delivery and idempotent consumers.

---

## 5. Non-Functional Requirements

### 5.1 Performance

| ID | Requirement |
|---|---|
| NFR-PERF-01 | API p95 response time ≤ 300 ms and p99 ≤ 1 s for read endpoints at nominal load; ≤ 800 ms p95 for place-order (excluding external gateway time). |
| NFR-PERF-02 | Storefront Core Web Vitals at p75 on mobile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. |
| NFR-PERF-03 | Search results returned in ≤ 500 ms p95. |
| NFR-PERF-04 | Nominal capacity: 50,000 concurrent users, 500 orders/minute; peak (flash sale) capacity: 200,000 concurrent users, 3,000 orders/minute. |
| NFR-PERF-05 | Images served via CDN in modern formats (WebP/AVIF) with responsive sizes. |

### 5.2 Scalability
| ID | Requirement |
|---|---|
| NFR-SCAL-01 | Stateless application services shall scale horizontally with auto-scaling on CPU/latency/queue depth. |
| NFR-SCAL-02 | Design shall support 10 million products, 5 million users and 50,000 sellers within 3 years without re-architecture. |
| NFR-SCAL-03 | Flash-sale traffic shall be isolated (queueing / rate-limiting / pre-warmed caches) so it does not degrade normal browsing. |

### 5.3 Availability & Reliability
| ID | Requirement |
|---|---|
| NFR-AVAIL-01 | Monthly availability ≥ 99.9 % for storefront, checkout and payment flows (excluding announced maintenance ≤ 4 h/month, off-peak). |
| NFR-AVAIL-02 | RPO ≤ 5 minutes; RTO ≤ 1 hour. Automated daily backups retained 30 days; restore tested quarterly. |
| NFR-AVAIL-03 | Deployment across ≥ 2 availability zones; zero-downtime (rolling/blue-green) deployments. |
| NFR-AVAIL-04 | Failure of a non-critical dependency (recommendations, reviews, analytics) shall not block browsing or checkout (graceful degradation, circuit breakers, timeouts). |
| NFR-AVAIL-05 | Payment and order state changes shall be durable and consistent; no order shall be lost or double-charged (outbox pattern / saga with compensation). |

### 5.4 Security
| ID | Requirement |
|---|---|
| NFR-SEC-01 | Comply with OWASP ASVS Level 2; no open Critical/High findings from SAST/DAST/penetration test before go-live. Annual third-party pen test. |
| NFR-SEC-02 | Passwords hashed with Argon2id (or bcrypt cost ≥ 12). |
| NFR-SEC-03 | Access tokens short-lived (≤ 15 min) with rotating refresh tokens; refresh-token reuse detection revokes the session. |
| NFR-SEC-04 | Authorization enforced server-side on every request (RBAC + object-level ownership checks, e.g. a seller can only access its own orders). |
| NFR-SEC-05 | Data encrypted in transit (TLS 1.2+) and at rest (AES-256); PII fields (phone, ID numbers, bank accounts) additionally encrypted at application level. |
| NFR-SEC-06 | Secrets stored in a secrets manager; never in source code or images. |
| NFR-SEC-07 | Rate limiting per IP/user/endpoint; bot protection on login, OTP, registration, voucher and flash-sale endpoints. |
| NFR-SEC-08 | PCI DSS scope minimized per C-02; annual SAQ completed. |
| NFR-SEC-09 | Uploaded files validated (type, size, malware scan), stored outside web root, served from separate domain. |
| NFR-SEC-10 | Security events (login, MFA changes, permission changes, payout account changes) logged and alerted; logs retained ≥ 1 year. |

### 5.5 Privacy & Compliance
| ID | Requirement |
|---|---|
| NFR-PRIV-01 | Explicit, granular consent captured and recorded for personal-data processing and marketing. |
| NFR-PRIV-02 | Privacy Policy and Terms must be accepted at registration; versioned acceptance stored. |
| NFR-PRIV-03 | Data-subject requests (access, correction, deletion, export) fulfilled within statutory deadlines. |
| NFR-PRIV-04 | PII shall not appear in logs, analytics events or URLs. |
| NFR-PRIV-05 | Sellers receive only the buyer data needed for fulfilment (name, masked phone, address) and lose access after the order closes + 30 days. |
| NFR-PRIV-06 | The platform shall display legally required e-commerce information (operator details, registration, dispute resolution mechanism). |

### 5.6 Usability & Accessibility
| ID | Requirement |
|---|---|
| NFR-USE-01 | A first-time customer shall be able to find a product and complete a purchase in ≤ 5 minutes without help (validated by usability test, ≥ 80 % success). |
| NFR-USE-02 | Checkout completed in ≤ 3 screens from cart. |
| NFR-USE-03 | WCAG 2.2 AA compliance for storefront and Seller Center. |
| NFR-USE-04 | Full localization: Vietnamese and English text, number, date and currency formats. |

### 5.7 Maintainability & Operability
| ID | Requirement |
|---|---|
| NFR-MAINT-01 | Automated test coverage ≥ 70 % lines for backend domain logic; end-to-end tests for critical journeys (register, search, checkout, pay, cancel, return). |
| NFR-MAINT-02 | CI/CD pipeline with lint, tests, security scans, and staged environments (dev → staging → production). |
| NFR-MAINT-03 | Centralized structured logging, metrics and distributed tracing with correlation IDs; dashboards and alerting for SLOs. |
| NFR-MAINT-04 | Infrastructure as code; environments reproducible. |
| NFR-MAINT-05 | Database schema changes via versioned migrations, backward compatible for zero-downtime deploys. |
| NFR-MAINT-06 | Feature flags for gradual rollout and quick disable. |

### 5.8 Portability & Compatibility
| ID | Requirement |
|---|---|
| NFR-PORT-01 | Services containerized; no hard dependency on a single cloud vendor's proprietary runtime for core domain services. |
| NFR-PORT-02 | Public APIs backward compatible within a major version; deprecations announced ≥ 90 days ahead. |

### 5.9 SEO
| ID | Requirement |
|---|---|
| NFR-SEO-01 | Product, category and shop pages server-side rendered (SSR/SSG) and indexable. |
| NFR-SEO-02 | XML sitemaps, canonical URLs, robots.txt, structured data (schema.org Product, Offer, AggregateRating, BreadcrumbList). |
| NFR-SEO-03 | 301 redirects when slugs change; proper 404/410 for removed products. |

---

## 6. Data Requirements

### 6.1 Core Entities (Logical Data Model)

| Entity | Key attributes | Relationships |
|---|---|---|
| User | id, email, phone, password_hash, status, roles, created_at | 1–N Address, 1–N Order, 0–1 Seller membership |
| Address | id, user_id, recipient, phone, province, district, ward, street, is_default, geo | N–1 User |
| Seller (Shop) | id, owner_user_id, name, slug, type, tax_code, kyc_status, status, rating | 1–N Product, 1–N SellerStaff, 1–N SubOrder |
| Category | id, parent_id, name, level, attribute_schema, commission_rate | tree; 1–N Product |
| Brand | id, name, logo | 1–N Product |
| Product (SPU) | id, seller_id, category_id, brand_id, title, description, status, attributes | 1–N SKU, 1–N Media, 1–N Review |
| SKU | id, product_id, code, variant_values, price, list_price, weight, dims | 1–1 Inventory |
| Inventory | sku_id, available, reserved, sold, version | 1–N InventoryLog |
| Cart / CartItem | cart_id, user_id/device_id, sku_id, qty, selected | |
| Order (parent) | id, user_id, total, payment_status, created_at | 1–N SubOrder, 1–N Payment |
| SubOrder | id, order_id, seller_id, status, items_total, shipping_fee, discounts, address_snapshot | 1–N OrderItem, 0–N Shipment, 0–N ReturnRequest |
| OrderItem | id, sub_order_id, sku_id, product_snapshot, unit_price, qty, discounts | |
| Payment | id, order_id, method, amount, currency, status, gateway_ref | 0–N Refund |
| Refund | id, payment_id, amount, status, reason | |
| Shipment | id, sub_order_id, carrier, tracking_no, status, events | |
| ReturnRequest | id, sub_order_id, type, reason, evidence, status | 0–1 Dispute |
| Voucher | id, owner (platform/seller), type, value, conditions, budget, quantity, period | 1–N VoucherRedemption |
| Review | id, user_id, product_id, sku_id, order_item_id, rating, content, media, status | 0–1 SellerReply |
| LedgerEntry | id, seller_id, sub_order_id, type, amount, balance_after, created_at | immutable |
| Payout | id, seller_id, amount, bank_account_snapshot, status | |
| Notification | id, user_id, channel, template, payload, status | |
| AuditLog | id, actor, action, entity, before, after, ip, at | immutable |

### 6.2 Data Rules
- DR-01: Orders store immutable snapshots of product title, image, price and address at purchase time.
- DR-02: Monetary amounts stored as integer minor units (or DECIMAL(18,2)) plus currency code; never floating point.
- DR-03: Soft delete for business entities; hard delete only for PII under data-subject deletion (anonymize references).
- DR-04: Financial records (orders, payments, ledger, invoices) retained ≥ 10 years (accounting law).

### 6.3 Data Volume Estimates (Year 1)
| Data | Estimate |
|---|---|
| Users | 1,000,000 |
| Sellers | 10,000 |
| Products / SKUs | 2,000,000 / 6,000,000 |
| Orders | 5,000,000 / year (peak 100,000 / day) |
| Media storage | ~20 TB |

---

## 7. Business Rules

| ID | Rule |
|---|---|
| BR-01 | One checkout produces one sub-order per seller; each sub-order ships independently. |
| BR-02 | Prices shown to customers are VAT-inclusive. |
| BR-03 | Online payment window: 15 minutes (configurable); unpaid orders auto-cancel. |
| BR-04 | Customer may cancel freely while sub-order is "Pending confirmation"; afterwards subject to FR-ORD-03. |
| BR-05 | Seller must confirm within 24 h and hand over to carrier within 48 h of confirmation (excluding Sundays/public holidays, configurable). |
| BR-06 | Order auto-completes 3 days after delivery if customer neither confirms nor raises a return. |
| BR-07 | Return window: 7 days after delivery (category-configurable, e.g. 15 days for electronics with manufacturer defect). |
| BR-08 | Commission is calculated on item price after seller-funded discounts, excluding shipping fee. Platform-funded discounts do not reduce seller revenue. |
| BR-09 | Seller funds held 7 days after order completion before becoming withdrawable. |
| BR-10 | Refund SLA after approval: e-wallet ≤ 24 h, card/bank ≤ 7–15 business days (bank dependent), platform wallet instant. |
| BR-11 | Voucher discounts are pro-rated across order items for refund calculation on partial returns. |
| BR-12 | A customer may review a purchased SKU once, within 30 days after completion. |
| BR-13 | Prohibited/restricted items list maintained by Admin; listing a prohibited item results in removal and penalty points. |
| BR-14 | Seller accumulating ≥ N penalty points per quarter (configurable) is restricted or suspended. |
| BR-15 | Account deletion is blocked while the user has open orders, RMAs, disputes or a non-zero wallet/seller balance; financial records are retained in anonymized form. |
| BR-16 | COD orders above a configurable amount (e.g. 10,000,000 VND) require online payment. |

---

## 8. Release Plan & Prioritization

| Release | Scope | Target |
|---|---|---|
| **R1 — MVP** | All **M** requirements: auth, catalog, inventory, search, cart, checkout, payment (COD + 1 gateway + cards), orders, 2 carriers, returns & disputes, basic vouchers & discounts, reviews, Seller Center core, admin core, transactional notifications, CMS basics, core dashboards. Web storefront + Seller Center + Admin. | Month 6 |
| **R2** | All **S** requirements: mobile apps, social login, flash sales, bundles, chat, wishlist & price-drop alerts, recommendations, staff sub-accounts, seller performance, e-invoices, fraud rules, platform wallet, landing page builder. | Month 9 |
| **R3** | **C** requirements: loyalty & referrals, Seller Open API, image search, Q&A, shop decoration, BNPL. | Month 12+ |

---

## 9. Acceptance Criteria

The system is accepted for R1 go-live when:

1. All **M** functional requirements pass UAT test cases traced in the Requirements Traceability Matrix (RTM).
2. Critical end-to-end journeys pass in staging with real sandbox integrations:
   - Guest → register → search → add to cart → checkout (multi-seller) → pay online → seller ships → delivered → review.
   - COD order → delivered → completed → seller payout calculated correctly.
   - Order → return request → seller rejects → dispute → admin refunds → ledger and payout correct.
   - Unpaid online order auto-cancels and stock is released.
3. Load test meets NFR-PERF-01 and NFR-PERF-04 (peak profile) for 1 hour without errors > 0.1 %.
4. Concurrency test: 1,000 simultaneous purchases of a SKU with stock 100 → exactly 100 orders succeed, no overselling; voucher with quantity 50 redeemed exactly 50 times.
5. Security: pen test with no open Critical/High findings; PCI SAQ completed.
6. Backup restore and AZ failover drills meet NFR-AVAIL-02.
7. Accessibility audit passes WCAG 2.2 AA on core pages.
8. Legal pages, consent flows and e-commerce registration information are in place.

### 9.1 Example Detailed Acceptance Criteria (Gherkin)

```gherkin
Feature: Stock reservation at checkout (FR-INV-02, FR-PAY-04)

  Scenario: Unpaid online order is cancelled and stock released
    Given SKU "TSHIRT-RED-M" has 5 available units
    And customer "An" places an order for 2 units with payment method "E-wallet"
    Then the SKU shows 3 available and 2 reserved units
    When 15 minutes pass without a successful payment notification
    Then the order status becomes "Cancelled - Payment timeout"
    And the SKU shows 5 available and 0 reserved units
    And customer "An" receives a cancellation notification
```

```gherkin
Feature: Multi-seller checkout (FR-CHK-04)

  Scenario: Cart with items from two sellers
    Given the cart contains 1 item from "Shop A" and 2 items from "Shop B"
    When the customer completes checkout with COD
    Then 1 parent order and 2 sub-orders are created
    And each seller sees only its own sub-order in Seller Center
```

---

## 10. Appendices

### 10.1 Order State Machine

```
                ┌──────────────────────┐
  (online pay)  │   PENDING_PAYMENT    │──timeout/cancel──► CANCELLED
                └──────────┬───────────┘
                           │ paid (or COD placed)
                ┌──────────▼───────────┐
                │ PENDING_CONFIRMATION │──customer cancel / seller reject / SLA breach──► CANCELLED (+refund)
                └──────────┬───────────┘
                           │ seller confirms
                ┌──────────▼───────────┐
                │    READY_TO_SHIP     │──cancel (approved)──► CANCELLED (+refund)
                └──────────┬───────────┘
                           │ carrier picks up
                ┌──────────▼───────────┐
                │      SHIPPING        │──delivery failed N times──► RETURNING_TO_SELLER ──► RETURNED (+refund)
                └──────────┬───────────┘
                           │ delivered
                ┌──────────▼───────────┐
                │      DELIVERED       │──return requested──► RETURN_IN_PROGRESS ──► REFUNDED / (rejected) COMPLETED
                └──────────┬───────────┘
                           │ customer confirms / auto after 3 days
                ┌──────────▼───────────┐
                │      COMPLETED       │──► funds released to seller after holding period
                └──────────────────────┘
```

### 10.2 Key Use Case — Place Order

| Field | Description |
|---|---|
| ID | UC-01 |
| Actor | Customer |
| Preconditions | Customer logged in; cart has ≥ 1 selected in-stock item; delivery address exists |
| Main flow | 1. Customer clicks "Checkout". 2. System shows checkout summary grouped by seller with shipping fees. 3. Customer selects vouchers and payment method. 4. Customer clicks "Place order". 5. System re-validates price/stock/vouchers, reserves stock, creates order + sub-orders (idempotent). 6a. COD: system confirms order and notifies customer and sellers. 6b. Online: system redirects to gateway; gateway sends IPN; system verifies signature and amount, marks paid, notifies parties. |
| Alternate flows | A1: Price/stock changed → show differences, require re-confirmation. A2: Voucher no longer valid → remove and recalculate. A3: Payment failed → order stays PENDING_PAYMENT, customer may retry or change method within window. A4: Address not serviceable by any carrier → block seller group with message. |
| Postconditions | Order(s) created, stock reserved, notifications sent, events emitted for analytics. |

### 10.3 Open Issues

| # | Question | Impact |
|---|---|---|
| OI-01 | Marketplace (multi-vendor) vs. single-brand store — confirm marketplace model (assumed). | Whole Seller/Finance scope |
| OI-02 | Target market(s) and legal entity — Vietnam only (assumed)? | Payments, carriers, compliance, language |
| OI-03 | Which payment gateways and carriers are contracted for R1? | Integration scope |
| OI-04 | Does the platform collect payment on behalf of sellers (escrow model, assumed) or do sellers get paid directly? | Licensing, finance module |
| OI-05 | Commission rates and fee structure per category. | FIN configuration |
| OI-06 | Are mobile apps required at MVP or can R1 launch web-only (assumed web-only, PWA)? | Timeline, budget |
| OI-07 | Preferred tech stack / hosting provider and budget constraints. | Architecture |
| OI-08 | Expected launch traffic and marketing events (e.g. 11.11, 12.12 sales). | Capacity planning |

### 10.4 Requirements Traceability Matrix (template)

| Req ID | Design ref | Implementation (module/PR) | Test case ID(s) | Status |
|---|---|---|---|---|
| FR-AUTH-01 | | | TC-AUTH-001..005 | Not started |
| … | | | | |
