<script lang="ts">
	import LikeButton from '$lib/components/motion/like-button.svelte';
	import BookmarkButton from '$lib/components/motion/bookmark-button.svelte';
	import UpvoteButton from '$lib/components/motion/upvote-button.svelte';
	import CopyButton from '$lib/components/motion/copy-button.svelte';
	import FollowButton from '$lib/components/motion/follow-button.svelte';
	import StarRating from '$lib/components/motion/star-rating.svelte';
	import AddToCart from '$lib/components/motion/add-to-cart.svelte';
	import SoundProvider from '$lib/sound-provider.svelte';

	let liked = $state(false);
	let saved = $state(false);
	let voted = $state(false);
	let following = $state(false);
	let rating = $state(0);
	let quantity = $state(0);
</script>

<svelte:head><title>Micro-interactions — beUI Svelte playground</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Micro-interactions</h1>
<p class="mt-2 text-sm text-neutral-500">
	Like, bookmark, vote, copy, follow, rate and fill a cart — press each control and watch it
	settle.
</p>

<SoundProvider>
	<div class="mt-10 flex flex-col items-center gap-12">
		<section id="like-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Like button</h2>
			<LikeButton sound count={128} bind:liked />
		</section>

		<section id="bookmark-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Bookmark button</h2>
			<BookmarkButton sound bind:saved />
		</section>

		<section id="upvote-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Upvote button</h2>
			<UpvoteButton sound count={482} bind:voted />
			<UpvoteButton sound count={482} orientation="horizontal" />
		</section>

		<section id="copy-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Copy button</h2>
			<CopyButton
				sound
				value="npx shadcn@latest add @beui/copy-button"
				showLabel
			/>
			<CopyButton sound value="hello@example.com" />
		</section>

		<section id="follow-button" class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Follow button</h2>
			<FollowButton sound name="Maya Chen" bind:following />
		</section>

		<section id="star-rating" class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Star rating</h2>
			<StarRating sound size={28} bind:value={rating} />
			<StarRating defaultValue={3} readOnly size={20} />
			<StarRating defaultValue={2} disabled size={20} />
		</section>

		<section id="add-to-cart" class="flex flex-col items-center gap-3">
			<h2 class="text-sm text-neutral-500">Add to cart</h2>
			<AddToCart sound bind:quantity />
		</section>
	</div>
</SoundProvider>
