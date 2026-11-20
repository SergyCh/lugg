type SignStageId = string;

declare type SignBannerAnnulledCountPhrase = (annulledCount: number) => string | null;

declare type SignBannerPhrase = string | SignBannerAnnulledCountPhrase;

declare type SignBannerProps = Omit<BannerProps, 'title' | 'description'> & {
	title: SignBannerPhrase,
	description: SignBannerPhrase,
}

declare type SignBannerMetaData = Record<SignStageId, { banner: SignBannerProps }>
