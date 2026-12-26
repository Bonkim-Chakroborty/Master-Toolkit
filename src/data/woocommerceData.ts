import type { LocalizedText } from '../types/i18n';

export interface WooHookReference {
  id: string;
  name: string;
  kind: 'action' | 'filter';
  area: 'product' | 'cart' | 'checkout' | 'order' | 'email';
  description: LocalizedText;
  snippet: string;
}

export interface WooShortcodeReference {
  id: string;
  tag: string;
  description: LocalizedText;
  attributes: string;
  example: string;
}

export interface WooMigrationItem {
  id: string;
  phase: 'backup' | 'deploy' | 'qa';
  title: LocalizedText;
  detail: LocalizedText;
}

export const WOO_HOOKS_REFERENCE: readonly WooHookReference[] = [
  {
    id: 'before-single-product-summary',
    name: 'woocommerce_before_single_product_summary',
    kind: 'action',
    area: 'product',
    description: {
      en: 'Fires before the product summary block on single product pages (images, badges).',
      bn: 'সিঙ্গেল প্রোডাক্ট পেজে সামারি অংশের আগে চলে (ছবি ও ব্যাজ দেখানোর জন্য)।',
    },
    snippet: "add_action('woocommerce_before_single_product_summary', 'my_custom_badge', 15);",
  },
  {
    id: 'single-product-summary',
    name: 'woocommerce_single_product_summary',
    kind: 'action',
    area: 'product',
    description: {
      en: 'Outputs title (5), rating (10), price (10), excerpt (20), add to cart (30), and meta (40).',
      bn: 'টাইটেল (5), রেটিং (10), মূল্য (10), বিবরণ (20), কার্ট বাটন (30) ও মেটা (40) রেন্ডার করে।',
    },
    snippet: "add_action('woocommerce_single_product_summary', 'my_delivery_note', 25);",
  },
  {
    id: 'after-shop-loop-item-title',
    name: 'woocommerce_after_shop_loop_item_title',
    kind: 'action',
    area: 'product',
    description: {
      en: 'Runs inside shop/archive loops right after the product title to append custom fields or stock.',
      bn: 'শপ লুপে প্রোডাক্ট টাইটেলের ঠিক পরে কাস্টম তথ্য বা স্টক ব্যাজ দেখাতে ব্যবহৃত হয়।',
    },
    snippet: "add_action('woocommerce_after_shop_loop_item_title', 'my_stock_label', 12);",
  },
  {
    id: 'get-price-html',
    name: 'woocommerce_get_price_html',
    kind: 'filter',
    area: 'product',
    description: {
      en: 'Filters the formatted HTML price output across single pages, loops, and blocks.',
      bn: 'সিঙ্গেল পেজ ও শপ লুপে প্রদর্শিত প্রোডাক্টের HTML মূল্য ফরম্যাট পরিবর্তন করে।',
    },
    snippet: "add_filter('woocommerce_get_price_html', function($price, $product) { return $price; }, 10, 2);",
  },
  {
    id: 'product-add-to-cart-text',
    name: 'woocommerce_product_single_add_to_cart_text',
    kind: 'filter',
    area: 'cart',
    description: {
      en: 'Customizes the Add to Cart button label on single product pages.',
      bn: 'সিঙ্গেল প্রোডাক্ট পেজের Add to Cart বাটনের লেখা পরিবর্তন করে।',
    },
    snippet: "add_filter('woocommerce_product_single_add_to_cart_text', fn() => __('Buy Now', 'theme'));",
  },
  {
    id: 'cart-item-data',
    name: 'woocommerce_get_item_data',
    kind: 'filter',
    area: 'cart',
    description: {
      en: 'Displays custom product metadata inside cart and checkout line items.',
      bn: 'কার্ট ও চেকআউট লাইন আইটেমে কাস্টম প্রোডাক্ট মেটাডেটা প্রদর্শন করে।',
    },
    snippet: "add_filter('woocommerce_get_item_data', 'my_display_cart_meta', 10, 2);",
  },
  {
    id: 'checkout-fields',
    name: 'woocommerce_checkout_fields',
    kind: 'filter',
    area: 'checkout',
    description: {
      en: 'Adds, removes, reorders, or changes validation rules for billing, shipping, and order fields.',
      bn: 'বিলিং, শিপিং ও অর্ডার ফিল্ড যোগ, বাদ বা সাজানোর জন্য ব্যবহৃত হয়।',
    },
    snippet: "add_filter('woocommerce_checkout_fields', function($fields) { return $fields; });",
  },
  {
    id: 'checkout-order-processed',
    name: 'woocommerce_checkout_order_processed',
    kind: 'action',
    area: 'checkout',
    description: {
      en: 'Fires immediately after checkout creates an order in the database.',
      bn: 'চেকআউট থেকে ডাটাবেসে নতুন অর্ডার তৈরি হওয়ার পরপরই চলে।',
    },
    snippet: "add_action('woocommerce_checkout_order_processed', 'my_sync_order', 10, 3);",
  },
  {
    id: 'order-status-completed',
    name: 'woocommerce_order_status_completed',
    kind: 'action',
    area: 'order',
    description: {
      en: 'Triggers when an order transitions to completed status—ideal for CRM or fulfillment webhooks.',
      bn: 'অর্ডার completed স্ট্যাটাসে গেলে চলে—CRM বা ডেলিভারি ইন্টিগ্রেশনের জন্য উপযোগী।',
    },
    snippet: "add_action('woocommerce_order_status_completed', 'my_notify_fulfillment', 10, 1);",
  },
  {
    id: 'thankyou',
    name: 'woocommerce_thankyou',
    kind: 'action',
    area: 'order',
    description: {
      en: 'Runs on the order received confirmation page with the order ID available.',
      bn: 'অর্ডার নিশ্চিতকরণ (Thank You) পেজে অর্ডার আইডিসহ চলে।',
    },
    snippet: "add_action('woocommerce_thankyou', 'my_order_tracking_pixel', 10, 1);",
  },
  {
    id: 'email-order-meta',
    name: 'woocommerce_email_order_meta',
    kind: 'action',
    area: 'email',
    description: {
      en: 'Injects custom delivery notes or order fields into WooCommerce transactional emails.',
      bn: 'WooCommerce অর্ডার ইমেইলে অতিরিক্ত তথ্য বা ডেলিভারি নোট যুক্ত করে।',
    },
    snippet: "add_action('woocommerce_email_order_meta', 'my_email_extra_info', 10, 4);",
  },
];

export const WOO_SHORTCODES_REFERENCE: readonly WooShortcodeReference[] = [
  {
    id: 'products',
    tag: '[products]',
    description: {
      en: 'Flexible grid replacing legacy product list shortcodes. Filter by category, tag, SKU, sale, or best-sellers.',
      bn: 'ক্যাটাগরি, ট্যাগ, SKU বা বেস্ট-সেলার অনুযায়ী প্রোডাক্ট গ্রিড দেখানোর প্রধান শর্টকোড।',
    },
    attributes: 'limit, columns, paginate, orderby, order, category, on_sale, best_selling, ids, skus',
    example: '[products limit="8" columns="4" category="featured" orderby="popularity" paginate="true"]',
  },
  {
    id: 'product-page',
    tag: '[product_page]',
    description: {
      en: 'Embeds a complete single product page inside any post, landing page, or campaign funnel.',
      bn: 'যেকোনো ল্যান্ডিং পেজ বা পোস্টে সম্পূর্ণ সিঙ্গেল প্রোডাক্ট পেজ এমবেড করে।',
    },
    attributes: 'id, sku',
    example: '[product_page sku="PRO-001"]',
  },
  {
    id: 'product-categories',
    tag: '[product_categories]',
    description: {
      en: 'Displays a grid of product category cards with optional hierarchy and empty-category controls.',
      bn: 'প্রোডাক্ট ক্যাটাগরি কার্ডের গ্রিড দেখায়।',
    },
    attributes: 'number, orderby, order, columns, hide_empty, parent, ids',
    example: '[product_categories number="6" columns="3" hide_empty="1" parent="0"]',
  },
  {
    id: 'add-to-cart',
    tag: '[add_to_cart]',
    description: {
      en: 'Renders a standalone Add to Cart button and optional price for a specific product.',
      bn: 'নির্দিষ্ট প্রোডাক্টের জন্য আলাদা Add to Cart বাটন ও মূল্য দেখায়।',
    },
    attributes: 'id, sku, style, show_price, quantity, class',
    example: '[add_to_cart id="42" show_price="true" quantity="1"]',
  },
  {
    id: 'cart',
    tag: '[woocommerce_cart]',
    description: {
      en: 'Renders the classic WooCommerce shopping cart page (line items, coupons, totals).',
      bn: 'ক্লাসিক WooCommerce কার্ট পেজ প্রদর্শন করে।',
    },
    attributes: 'None',
    example: '[woocommerce_cart]',
  },
  {
    id: 'checkout',
    tag: '[woocommerce_checkout]',
    description: {
      en: 'Renders the classic checkout flow (billing, shipping, payment gateways).',
      bn: 'ক্লাসিক চেকআউট ফর্ম ও পেমেন্ট গেটওয়ে দেখায়।',
    },
    attributes: 'None',
    example: '[woocommerce_checkout]',
  },
  {
    id: 'my-account',
    tag: '[woocommerce_my_account]',
    description: {
      en: 'Displays customer dashboard: orders, downloads, addresses, and account details.',
      bn: 'গ্রাহকের অর্ডার, ডাউনলোড, ঠিকানা ও অ্যাকাউন্ট ড্যাশবোর্ড দেখায়।',
    },
    attributes: 'order_count',
    example: '[woocommerce_my_account]',
  },
  {
    id: 'order-tracking',
    tag: '[woocommerce_order_tracking]',
    description: {
      en: 'Public lookup form allowing customers to check order status by Order ID and billing email.',
      bn: 'অর্ডার আইডি ও ইমেইল দিয়ে গ্রাহকের অর্ডার স্ট্যাটাস দেখার ফর্ম।',
    },
    attributes: 'None',
    example: '[woocommerce_order_tracking]',
  },
];

export const WOO_MIGRATION_CHECKLIST: readonly WooMigrationItem[] = [
  {
    id: 'mig-backup-live',
    phase: 'backup',
    title: { en: 'Full backup of live files & MySQL database', bn: 'লাইভ ফাইল ও MySQL ডাটাবেসের পূর্ণ ব্যাকআপ' },
    detail: {
      en: 'Verify backup archive downloads and test restore integrity before touching production.',
      bn: 'প্রোডাকশনে কাজ করার আগে ব্যাকআপ ডাউনলোড ও অখণ্ডতা যাচাই করুন।',
    },
  },
  {
    id: 'mig-freeze-orders',
    phase: 'backup',
    title: { en: 'Enable maintenance mode & pause new orders', bn: 'মেইনটেন্যান্স মোড চালু করে নতুন অর্ডার সাময়িক স্থগিত' },
    detail: {
      en: 'Avoid losing customer orders, inventory decrements, or webhook events placed during push.',
      bn: 'ডিপ্লয়মেন্টের সময় নতুন অর্ডার বা ইনভেন্টরি পরিবর্তন হারানো এড়াতে এটি জরুরি।',
    },
  },
  {
    id: 'mig-preserve-orders',
    phase: 'backup',
    title: { en: 'Confirm live orders/customers delta is preserved', bn: 'লাইভ অর্ডার ও গ্রাহক ডেটা সংরক্ষণ নিশ্চিত করুন' },
    detail: {
      en: 'Never overwrite live wp_wc_orders, wp_woocommerce_order_items, or user accounts with stale staging data.',
      bn: 'পুরনো স্টেজিং ডেটা দিয়ে কখনোই লাইভ অর্ডার বা গ্রাহক টেবিল ওভাররাইট করবেন না।',
    },
  },
  {
    id: 'mig-search-replace',
    phase: 'deploy',
    title: { en: 'Run serialized-safe URL search & replace', bn: 'সিরিয়ালাইজ-নিরাপদ URL সার্চ ও রিপ্লেস' },
    detail: {
      en: 'Use WP-CLI (`wp search-replace`) so PHP serialized options and Elementor/meta data stay valid.',
      bn: 'WP-CLI ব্যবহার করুন যাতে PHP সিরিয়ালাইজড ডেটা নষ্ট না হয়।',
    },
  },
  {
    id: 'mig-disable-staging-flags',
    phase: 'deploy',
    title: { en: 'Switch payment gateways, SMTP & webhooks to live mode', bn: 'পেমেন্ট গেটওয়ে, SMTP ও ওয়েবহুক লাইভ মোডে নিন' },
    detail: {
      en: 'Verify Stripe/bKash/SSLCommerz keys are live credentials and disable test email traps.',
      bn: 'পেমেন্ট গেটওয়ে কী লাইভ মোডে আছে ও ইমেইল ডেলিভারি চালু আছে তা যাচাই করুন।',
    },
  },
  {
    id: 'mig-index-flush',
    phase: 'deploy',
    title: { en: 'Turn off Search Engine Discourage & flush permalinks/cache', bn: 'সার্চ ইঞ্জিন ব্লক বন্ধ ও পার্মালিংক/ক্যাশ ফ্লাশ করুন' },
    detail: {
      en: 'Uncheck "Discourage search engines", re-save Permalinks, and clear object/CDN caches.',
      bn: 'ইনডেক্সিং চালু করুন, পার্মালিংক সেভ করুন এবং CDN/অবজেক্ট ক্যাশ পরিষ্কার করুন।',
    },
  },
  {
    id: 'mig-test-checkout',
    phase: 'qa',
    title: { en: 'Run end-to-end test order & confirm email notifications', bn: 'টেস্ট অর্ডার ও ইমেইল নোটিফিকেশন যাচাই করুন' },
    detail: {
      en: 'Verify cart totals, coupons, shipping zones, tax calculation, thank-you page, and admin/customer emails.',
      bn: 'কার্ট, কুপন, শিপিং, ট্যাক্স, থ্যাংক-ইউ পেজ এবং ইমেইল নোটিফিকেশন পরীক্ষা করুন।',
    },
  },
  {
    id: 'mig-monitor-logs',
    phase: 'qa',
    title: { en: 'Check WooCommerce Status, fatal-errors logs & disable maintenance', bn: 'WooCommerce Status ও এরর লগ দেখে লাইভ চালু করুন' },
    detail: {
      en: 'Confirm zero fatal PHP errors, healthy Action Scheduler queue, then reopen the store to traffic.',
      bn: 'কোনো মারাত্মক PHP ত্রুটি না থাকলে মেইনটেন্যান্স মোড বন্ধ করে স্টোর চালু করুন।',
    },
  },
];
