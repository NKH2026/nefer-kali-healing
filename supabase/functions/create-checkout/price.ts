// Turns what a visitor asked for into what it really costs, using only the database.

export interface CheckoutItem {
    productId: string;
    variantId?: string;
    title: string;
    variantTitle?: string;
    price: number;
    quantity: number;
    image: string;
    isSubscription: boolean;
    subscriptionFrequency?: string;
    category?: string;
}

type Priced = { items: CheckoutItem[] } | { error: string };

export async function priceItems(db: any, requested: any[]): Promise<Priced> {
    if (requested.length > 50) return { error: 'There are too many items in your cart.' };
    const ids = [...new Set(requested.map((i) => String(i?.productId)))];

    const [products, sizes] = await Promise.all([
        db.from('products')
            .select('id, title, price, category, featured_image_url, is_sold_out, is_digital, is_preorder, has_variants, track_inventory, allow_backorders, inventory_quantity, subscription_available, subscription_discount_percent')
            .in('id', ids).eq('status', 'active').eq('published', true),
        db.from('product_variants').select('id, product_id, title, option1, option2, price, inventory_quantity').in('product_id', ids),
    ]);
    if (products.error || sizes.error) {
        console.error('Price lookup failed:', products.error || sizes.error);
        return { error: 'We could not check the prices just now. Please try again.' };
    }

    const items: CheckoutItem[] = [];
    const wanted = new Map<string, number>(); // one size can be on two lines: once, and as a subscription
    for (const want of requested) {
        const product = products.data.find((p: any) => p.id === want?.productId);
        if (!product) return { error: 'Something in your cart is no longer available. Please remove it and try again.' };
        if (product.is_sold_out) return { error: `${product.title} is sold out. Please remove it and try again.` };

        const size = want.variantId ? sizes.data.find((v: any) => v.id === want.variantId && v.product_id === product.id) : null;
        if (want.variantId && !size) return { error: `That size of ${product.title} is no longer available. Please choose it again.` };
        if (!size && product.has_variants && sizes.data.some((v: any) => v.product_id === product.id)) {
            return { error: `Please remove ${product.title} from your cart, then add it again from its page so you can choose a size.` };
        }

        const quantity = want.quantity;
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return { error: `Please check the quantity of ${product.title}.` };

        // How many are left. Downloads, preorders and backorders do not run out.
        const counted = size || (product.track_inventory && product.inventory_quantity !== null);
        if (counted && !product.is_digital && !product.is_preorder && !product.allow_backorders) {
            const key = size?.id || product.id;
            const total = (wanted.get(key) || 0) + quantity;
            wanted.set(key, total);
            const left = Math.max(0, Number((size || product).inventory_quantity) || 0);
            if (left === 0) return { error: `${product.title} is sold out${size ? ' in that size' : ''}. Please remove it and try again.` };
            if (total > left) return { error: `Only ${left} of ${product.title} ${left === 1 ? 'is' : 'are'} left${size ? ' in that size' : ''}. Please lower the quantity.` };
        }

        const isSubscription = want.isSubscription === true;
        if (isSubscription && !product.subscription_available) return { error: `${product.title} is not available as a subscription.` };

        // A size without its own price costs the same as the product, as on the product page.
        let price = Number(size?.price) || Number(product.price);
        if (isSubscription) price *= 1 - (Number(product.subscription_discount_percent) || 0) / 100;
        if (!(price > 0)) return { error: `${product.title} does not have a price yet. Please contact us to order it.` };

        items.push({
            productId: product.id,
            variantId: size?.id,
            title: product.title,
            variantTitle: size ? [size.option1, size.option2].filter(Boolean).join(' / ') || size.title : undefined,
            price,
            quantity,
            image: product.featured_image_url || '',
            isSubscription,
            subscriptionFrequency: isSubscription ? want.subscriptionFrequency : undefined,
            category: product.category,
        });
    }
    return { items };
}
