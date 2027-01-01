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
    const sizeIds = [...new Set(requested.filter((i) => i?.variantId).map((i) => String(i.variantId)))];

    const [products, sizes] = await Promise.all([
        db.from('products')
            .select('id, title, price, category, featured_image_url, is_sold_out, subscription_available, subscription_discount_percent')
            .in('id', ids).eq('status', 'active').eq('published', true),
        sizeIds.length
            ? db.from('product_variants').select('id, product_id, title, option1, option2, price').in('id', sizeIds)
            : { data: [], error: null },
    ]);
    if (products.error || sizes.error) {
        console.error('Price lookup failed:', products.error || sizes.error);
        return { error: 'We could not check the prices just now. Please try again.' };
    }

    const items: CheckoutItem[] = [];
    for (const want of requested) {
        const product = products.data.find((p: any) => p.id === want?.productId);
        if (!product) return { error: 'Something in your cart is no longer available. Please remove it and try again.' };
        if (product.is_sold_out) return { error: `${product.title} is sold out. Please remove it and try again.` };

        const size = want.variantId ? sizes.data.find((v: any) => v.id === want.variantId && v.product_id === product.id) : null;
        if (want.variantId && !size) return { error: `That size of ${product.title} is no longer available. Please choose it again.` };

        const quantity = want.quantity;
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return { error: `Please check the quantity of ${product.title}.` };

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
