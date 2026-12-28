// Isi halaman Docs (Inggris dan Mandarin). Setiap teks: [en, zh].
export type L = [string, string];
export type Viz = 'flow' | 'collat' | 'fees' | 'liq';
export type Block =
  | { p: L }
  | { ul: L[] }
  | { steps: [L, L][] }
  | { table: { head: L[]; rows: (L | string)[][] } }
  | { note: L; tone?: 'tip' | 'warn' }
  | { viz: Viz };
export type Sec = { id: string; group: L; title: L; lead: L; blocks: Block[] };

const START: L = ['Start here', '入门'];
const FUNDS: L = ['Funds', '资金'];
const TRADE: L = ['Trading', '交易'];
const EARN: L = ['Rewards', '奖励'];
const SAFE: L = ['Safety', '安全'];

export const DOCS: Sec[] = [
  {
    id: 'intro',
    group: START,
    title: ['What is LINTEL', '什么是 LINTEL'],
    lead: ['A perpetual futures exchange on X Layer, built on Orderly’s shared order book.', '一个基于 Orderly 共享订单簿、运行在 X Layer 上的永续合约交易所。'],
    blocks: [
      { p: ['LINTEL is the screen you trade on. Orders are matched on Orderly’s order book, which many exchanges share, so the book is deeper than any single small venue. Your money sits in Orderly’s vault contract on X Layer, never with LINTEL.', 'LINTEL 是你交易的界面。订单在 Orderly 的订单簿上撮合，许多交易所共享这本订单簿，因此深度远超单个小平台。你的资金存放在 X Layer 上的 Orderly 金库合约中，LINTEL 从不经手。'] },
      { viz: 'flow' },
      { ul: [
        ['Perpetuals on crypto, stocks, gold, silver and oil, up to 20× leverage.', '加密货币、股票、黄金、白银和原油的永续合约，最高 20 倍杠杆。'],
        ['Deposit from X Layer with USDT0, USDC, USDG or OKB.', '使用 USDT0、USDC、USDG 或 OKB 从 X Layer 存入。'],
        ['Swap and bridge built in, so funds from other chains can reach X Layer in one place.', '内置兑换和跨链，其他链的资金可以在同一处转到 X Layer。'],
        ['A practice mode with play money and real prices.', '使用模拟资金和真实价格的练习模式。'],
      ] },
    ],
  },
  {
    id: 'quickstart',
    group: START,
    title: ['Quick start', '快速开始'],
    lead: ['From wallet to first trade in five steps.', '五步完成从钱包到第一笔交易。'],
    blocks: [
      { steps: [
        [['Connect a wallet', '连接钱包'], ['Rabby, MetaMask, OKX Wallet or any browser wallet that supports X Layer.', 'Rabby、MetaMask、OKX Wallet 或任何支持 X Layer 的浏览器钱包。']],
        [['Switch to X Layer', '切换到 X Layer'], ['Keep a little OKB for gas and the deposit fee (about 0.003 OKB).', '准备少量 OKB 作为 gas 和存入手续费（约 0.003 OKB）。']],
        [['Create your account', '创建账户'], ['Two signatures, no gas: one creates your Orderly account, one enables trading.', '两次签名，无需 gas：一次创建 Orderly 账户，一次开启交易。']],
        [['Deposit', '存入'], ['Pick a token and amount. Tokens need an approval first, then the deposit.', '选择代币和数量。代币需要先授权，再存入。']],
        [['Trade', '交易'], ['Choose a market, side, size and leverage, then send the order.', '选择市场、方向、数量和杠杆，然后下单。']],
      ] },
      { note: ['New to perps? Switch the order form to Practice first. Same screen, play money, real prices.', '刚接触永续合约？先把下单面板切换到练习模式。同样的界面，模拟资金，真实价格。'], tone: 'tip' },
    ],
  },
  {
    id: 'practice',
    group: START,
    title: ['Practice mode', '练习模式'],
    lead: ['$10,000 of play money that fills against the real order book.', '1 万美元模拟资金，按真实订单簿成交。'],
    blocks: [
      { p: ['Practice orders walk the live Orderly book, so fills, slippage, funding and liquidation behave like the real thing. Everything is stored in your browser only. Reset any time from the order form.', '练习订单按 Orderly 实时订单簿成交，成交、滑点、资金费和强平都与实盘一致。所有数据只保存在你的浏览器中，可随时在下单面板重置。'] },
      { p: ['Switch between Practice and Live at the top of the order form or on the Portfolio page.', '在下单面板顶部或资产页面切换练习和实盘。'] },
    ],
  },
  {
    id: 'account',
    group: FUNDS,
    title: ['Wallet and live account', '钱包与实盘账户'],
    lead: ['Your wallet is your login. Nothing to register by email.', '钱包就是你的登录方式，无需邮箱注册。'],
    blocks: [
      { p: ['The first time you go Live, LINTEL asks for two signatures. The first creates your Orderly account under LINTEL. The second creates a trading key that lives in this browser. Neither costs gas.', '首次进入实盘时，LINTEL 会请求两次签名。第一次在 LINTEL 下创建 Orderly 账户，第二次创建保存在本浏览器中的交易密钥。两次都不需要 gas。'] },
      { ul: [
        ['The trading key can place and cancel orders only. It cannot withdraw.', '交易密钥只能下单和撤单，不能提现。'],
        ['Withdrawals always need a fresh signature from your wallet.', '提现每次都需要钱包重新签名。'],
        ['On a new browser or device, sign once more to create a new key.', '换新浏览器或设备时，再签名一次即可创建新密钥。'],
      ] },
    ],
  },
  {
    id: 'deposit',
    group: FUNDS,
    title: ['Deposit and withdraw', '存入与提取'],
    lead: ['Funds move between your wallet on X Layer and Orderly’s vault.', '资金在你的 X Layer 钱包和 Orderly 金库之间流动。'],
    blocks: [
      { table: {
        head: [['', ''], ['Deposit', '存入'], ['Withdraw', '提取']],
        rows: [
          [['Where', '位置'], ['From your wallet on X Layer', '从你的 X Layer 钱包'], ['To the same wallet on X Layer', '到 X Layer 上的同一钱包']],
          [['Steps', '步骤'], ['Approve, then deposit (OKB skips approval)', '授权后存入（OKB 无需授权）'], ['One wallet signature', '一次钱包签名']],
          [['Fee', '费用'], ['About 0.003 OKB, paid with the deposit', '约 0.003 OKB，随存入支付'], ['1 USDT0 / USDC / USDG, or 0.01 OKB', '1 USDT0 / USDC / USDG，或 0.01 OKB']],
          [['Time', '时间'], ['Usually under a minute', '通常一分钟内'], ['Usually a few minutes', '通常几分钟']],
        ],
      } },
      { p: ['Profit from closed trades is settled before it can be withdrawn. LINTEL does this for you during the withdrawal; your wallet may ask for one extra signature.', '已平仓的盈利需要先结算才能提取。LINTEL 会在提现时自动处理，钱包可能会多请求一次签名。'] },
      { note: ['Keep some OKB in your wallet. Gas and the deposit fee are paid in OKB on X Layer.', '钱包里请保留一些 OKB。X Layer 上的 gas 和存入手续费都用 OKB 支付。'], tone: 'warn' },
    ],
  },
  {
    id: 'collateral',
    group: FUNDS,
    title: ['Collateral', '抵押品'],
    lead: ['Every deposit counts toward your margin, at its own weight.', '每种存入资产都按各自的权重计入保证金。'],
    blocks: [
      { viz: 'collat' },
      { p: ['A $100 OKB deposit gives about $75 of margin. Swapping OKB to USDT0 before depositing turns all of it into margin. Each wallet can hold up to 1,000 OKB as collateral.', '存入价值 100 美元的 OKB 约可获得 75 美元保证金。存入前把 OKB 换成 USDT0，就能全部计入保证金。每个钱包最多可持有 1,000 OKB 作为抵押品。'] },
    ],
  },
  {
    id: 'swap',
    group: FUNDS,
    title: ['Swap on X Layer', '在 X Layer 兑换'],
    lead: ['Turn OKB into USDT0 or USDC before you deposit.', '存入前把 OKB 换成 USDT0 或 USDC。'],
    blocks: [
      { p: ['The Swap page finds the best route on X Layer through LI.FI, which often uses the OKX DEX aggregator. You sign the swap in your own wallet; LINTEL never touches the funds.', '兑换页面通过 LI.FI 在 X Layer 上寻找最优路径，通常会使用 OKX DEX 聚合器。你在自己的钱包中签署兑换，LINTEL 从不经手资金。'] },
      { ul: [
        ['You see the rate, route, network fee, provider fee and minimum received before you confirm.', '确认前可以看到汇率、路径、网络费、服务费和最少收到数量。'],
        ['Slippage is limited to 0.5%. If the price moves more, the swap reverts and your tokens stay put.', '滑点上限为 0.5%。价格变化超过此范围时兑换会回滚，代币保持不变。'],
      ] },
    ],
  },
  {
    id: 'bridge',
    group: FUNDS,
    title: ['Bridge to X Layer', '跨链到 X Layer'],
    lead: ['Bring USDC, USDT or ETH from Arbitrum, Base, Ethereum, Optimism, Polygon or BNB Chain.', '从 Arbitrum、Base、Ethereum、Optimism、Polygon 或 BNB Chain 带来 USDC、USDT 或 ETH。'],
    blocks: [
      { steps: [
        [['Pick the source chain and token', '选择来源链和代币'], ['You need a little gas on that chain.', '需要该链上少量的 gas。']],
        [['Confirm in your wallet', '在钱包中确认'], ['An approval may come first for tokens.', '代币可能需要先授权。']],
        [['Receive on X Layer', '在 X Layer 收款'], ['Funds arrive as USDC or USDT0 at the same address, usually in under a minute.', '资金以 USDC 或 USDT0 到达同一地址，通常不到一分钟。']],
      ] },
      { note: ['Bridges charge a fee that is mostly fixed, so very small transfers cost more in percentage terms.', '跨链费用大部分是固定的，因此小额转账的费用比例更高。'], tone: 'tip' },
    ],
  },
  {
    id: 'orders',
    group: TRADE,
    title: ['Order types', '订单类型'],
    lead: ['Everything you need, from a simple market order to scaled entries.', '从简单的市价单到分批挂单，应有尽有。'],
    blocks: [
      { table: {
        head: [['Type', '类型'], ['What it does', '作用']],
        rows: [
          [['Market', '市价单'], ['Fills now at the best available prices.', '立即以最优可用价格成交。']],
          [['Limit', '限价单'], ['Rests at your price. Choose GTC, IOC, FOK or Post-only.', '挂在你的价格上，可选 GTC、IOC、FOK 或只做 Maker。']],
          [['Stop market', '止损市价单'], ['Sends a market order when the mark price hits your trigger.', '标记价格触及触发价时发送市价单。']],
          [['Stop limit', '止损限价单'], ['Sends a limit order when the trigger is hit.', '触发后发送限价单。']],
          [['Trailing stop', '追踪止损'], ['Follows the price by a set percentage and closes on a pullback.', '按设定百分比跟随价格，回撤时平仓。']],
          [['Scaled', '分批挂单'], ['Splits one order into 2 to 10 limit orders across a price range.', '把一个订单拆成 2 到 10 个限价单，分布在一个价格区间。']],
          [['TP / SL', '止盈 / 止损'], ['Closes the whole position at your take-profit or stop-loss price.', '在止盈或止损价格平掉整个仓位。']],
        ],
      } },
      { p: ['Reduce-only makes sure an order can only shrink your position, never flip it. Entry, liquidation, TP and SL lines are drawn on the chart while you fill in the form.', '只减仓可确保订单只会减少仓位，不会反向开仓。填写表单时，开仓价、强平价、止盈和止损线会画在图表上。'] },
      { note: ['Symbols such as BTCUSDC mean a BTC perpetual settled in USDC. There is no expiry date.', 'BTCUSDC 这类代码表示以 USDC 结算的 BTC 永续合约，没有到期日。'], tone: 'tip' },
    ],
  },
  {
    id: 'margin',
    group: TRADE,
    title: ['Leverage and margin', '杠杆与保证金'],
    lead: ['Leverage multiplies both gains and losses.', '杠杆同时放大收益和亏损。'],
    blocks: [
      { p: ['With 10× leverage, $100 of margin opens a $1,000 position. A 1% move in price is a 10% move on your margin. LINTEL lets you pick up to 20× per market.', '使用 10 倍杠杆，100 美元保证金可开 1,000 美元仓位。价格变动 1%，保证金变动 10%。LINTEL 每个市场最高可选 20 倍。'] },
      { table: {
        head: [['Mode', '模式'], ['How it works', '说明']],
        rows: [
          [['Cross', '全仓'], ['All positions share your free collateral. One losing trade can draw on the rest of your balance.', '所有仓位共享可用抵押品，一笔亏损可能动用余下的余额。']],
          [['Isolated', '逐仓'], ['Each position has its own margin. A liquidation only loses that margin.', '每个仓位有独立保证金，强平只损失该仓位的保证金。']],
        ],
      } },
    ],
  },
  {
    id: 'liquidation',
    group: TRADE,
    title: ['Liquidation', '强制平仓'],
    lead: ['If your margin falls below the maintenance level, the position is closed.', '保证金低于维持水平时，仓位会被平掉。'],
    blocks: [
      { viz: 'liq' },
      { p: ['Each market has a maintenance margin ratio. When your margin ratio drops to it, Orderly’s liquidation engine closes the position at the mark price and charges a liquidation fee. The estimated liquidation price is shown in the order form, on the chart and in the positions table.', '每个市场都有维持保证金率。当你的保证金率降到这一水平，Orderly 的强平引擎会按标记价格平仓并收取强平费。预估强平价会显示在下单面板、图表和仓位表中。'] },
      { note: ['Use a stop-loss, lower leverage or isolated margin to keep a bad trade from taking more than you planned.', '使用止损、降低杠杆或使用逐仓，避免一笔亏损超出你的计划。'], tone: 'warn' },
    ],
  },
  {
    id: 'fees',
    group: TRADE,
    title: ['Fees', '手续费'],
    lead: ['Simple, flat trading fees.', '简单统一的交易手续费。'],
    blocks: [
      { viz: 'fees' },
      { table: {
        head: [['', ''], ['Rate', '费率'], ['Example on $10,000', '1 万美元示例']],
        rows: [
          [['Taker (fills now)', 'Taker（立即成交）'], '0.06%', '$6.00'],
          [['Maker (rests on the book)', 'Maker（挂单成交）'], '0.02%', '$2.00'],
        ],
      } },
      { p: ['Network gas on X Layer is paid in OKB and is usually a fraction of a cent. Withdrawal and deposit fees are listed under Deposit and withdraw.', 'X Layer 的网络 gas 用 OKB 支付，通常不到一美分。存入和提取费用见“存入与提取”。'] },
    ],
  },
  {
    id: 'funding',
    group: TRADE,
    title: ['Funding', '资金费'],
    lead: ['A small payment between longs and shorts keeps the perp close to the index price.', '多空之间的小额支付让永续价格贴近指数价格。'],
    blocks: [
      { p: ['When the funding rate is positive, longs pay shorts. When it is negative, shorts pay longs. It is charged on your position size at each funding time, usually every 8 hours. The current rate and a countdown are shown in the market bar.', '资金费率为正时多头付给空头，为负时空头付给多头。在每个结算时间按仓位大小收取，通常每 8 小时一次。当前费率和倒计时显示在市场栏。'] },
    ],
  },
  {
    id: 'tools',
    group: TRADE,
    title: ['Portfolio, alerts and tools', '资产、提醒与工具'],
    lead: ['Track results and plan trades.', '追踪结果，规划交易。'],
    blocks: [
      { ul: [
        ['Portfolio: account value chart, win rate, profit factor, drawdown, PnL calendar and deposit history.', '资产：账户价值图、胜率、盈亏比、回撤、盈亏日历和存取记录。'],
        ['Alerts: price, 24h change and funding alerts with sound and browser notifications.', '提醒：价格、24 小时涨跌和资金费提醒，支持声音和浏览器通知。'],
        ['Tools: liquidation, position size, PnL and funding calculators.', '工具：强平、仓位、盈亏和资金费计算器。'],
        ['PnL card: share a closed trade as an image.', '盈亏卡片：把已平仓交易分享为图片。'],
      ] },
    ],
  },
  {
    id: 'referral',
    group: EARN,
    title: ['Referral', '推荐'],
    lead: ['Invite friends and earn a share of LINTEL’s trading fees.', '邀请好友，获得 LINTEL 交易手续费的分成。'],
    blocks: [
      { steps: [
        [['Get your code', '获取推荐码'], ['Your code appears on the Referral page once your account qualifies.', '账户达到条件后，推荐码会显示在推荐页面。']],
        [['Share your link', '分享链接'], ['Friends open LINTEL through your link and set up their live account.', '好友通过你的链接打开 LINTEL 并设置实盘账户。']],
        [['Earn', '获得收益'], ['You earn a share of the fees your friends pay, and they get a fee discount.', '你获得好友所付手续费的分成，好友获得手续费折扣。']],
      ] },
      { note: ['A referral code can only be linked before a friend’s first deposit. LINTEL links it automatically.', '推荐码只能在好友首次存入前绑定，LINTEL 会自动完成绑定。'], tone: 'tip' },
    ],
  },
  {
    id: 'leaderboard',
    group: EARN,
    title: ['Leaderboard and seasons', '排行榜与赛季'],
    lead: ['Weekly rankings of LINTEL traders by volume or PnL.', '按交易量或盈亏对 LINTEL 交易者进行每周排名。'],
    blocks: [
      { p: ['Rankings come from Orderly and refresh every few minutes. Each week starts Monday 00:00 UTC. Weekly prizes are coming soon. Points rank traders only and are not a promise of any token.', '排名数据来自 Orderly，每隔几分钟更新。每周从周一 UTC 00:00 开始。每周奖励即将推出。积分只用于排名，不代表任何代币承诺。'] },
    ],
  },
  {
    id: 'security',
    group: SAFE,
    title: ['Security', '安全'],
    lead: ['You keep control of your funds at every step.', '每一步资金都由你掌控。'],
    blocks: [
      { ul: [
        ['LINTEL never holds your money. Deposits go to Orderly’s vault contract on X Layer.', 'LINTEL 从不持有你的资金。存入资金进入 X Layer 上的 Orderly 金库合约。'],
        ['The trading key in your browser can trade but cannot withdraw. It expires after 365 days.', '浏览器中的交易密钥只能交易，不能提现，365 天后过期。'],
        ['Every withdrawal needs your wallet signature and goes only to your own address.', '每次提现都需要钱包签名，且只能提到你自己的地址。'],
        ['LINTEL will never ask for your seed phrase or private key.', 'LINTEL 永远不会索要你的助记词或私钥。'],
      ] },
    ],
  },
  {
    id: 'regions',
    group: SAFE,
    title: ['Restricted regions', '受限地区'],
    lead: ['Deposits and new orders are not available in some regions.', '部分地区不支持存入和新开订单。'],
    blocks: [
      { p: ['Following Orderly’s rules, deposits and trading are blocked in: the United States and its territories, Canada, Cuba, Iran, North Korea, Syria, Myanmar, Afghanistan, the Bahamas, Libya, Mali, Sudan, South Sudan, the Democratic Republic of the Congo, Crimea, Sevastopol, Donetsk and Luhansk. LINTEL also blocks Indonesia.', '根据 Orderly 的规则，以下地区禁止存入和交易：美国及其领地、加拿大、古巴、伊朗、朝鲜、叙利亚、缅甸、阿富汗、巴哈马、利比亚、马里、苏丹、南苏丹、刚果民主共和国、克里米亚、塞瓦斯托波尔、顿涅茨克和卢甘斯克。LINTEL 另外限制印度尼西亚。'] },
      { p: ['The website stays open everywhere, and withdrawals always work, so you can always take your money out.', '网站在所有地区都可访问，提现始终可用，你随时可以取回资金。'] },
    ],
  },
  {
    id: 'risk',
    group: SAFE,
    title: ['Risk disclosure', '风险披露'],
    lead: ['Please read before you trade with real money.', '用真实资金交易前请阅读。'],
    blocks: [
      { ul: [
        ['Perpetual futures are high risk. Leverage can wipe out your full margin quickly.', '永续合约风险很高，杠杆可能迅速亏光全部保证金。'],
        ['Prices can gap, liquidity can thin out, and orders may fill worse than expected.', '价格可能跳空，流动性可能变薄，订单可能以比预期更差的价格成交。'],
        ['Smart contracts, bridges and blockchains can fail or be attacked.', '智能合约、跨链桥和区块链可能出现故障或遭到攻击。'],
        ['Stock, gold, silver and oil markets track outside prices and can move when those markets are closed.', '股票、黄金、白银和原油市场跟踪外部价格，在这些市场休市时也可能波动。'],
        ['Nothing on LINTEL is financial advice. Only trade what you can afford to lose.', 'LINTEL 上的任何内容都不构成投资建议。只用你能承受损失的资金交易。'],
      ] },
    ],
  },
  {
    id: 'faq',
    group: SAFE,
    title: ['FAQ', '常见问题'],
    lead: ['Short answers to common questions.', '常见问题的简短回答。'],
    blocks: [
      { table: {
        head: [['Question', '问题'], ['Answer', '回答']],
        rows: [
          [['Is LINTEL custodial?', 'LINTEL 托管资金吗？'], ['No. Funds sit in Orderly’s vault contract and only your wallet can withdraw them.', '不托管。资金在 Orderly 金库合约中，只有你的钱包能提取。']],
          [['Which wallets work?', '支持哪些钱包？'], ['Any browser wallet that supports X Layer, such as Rabby, MetaMask or OKX Wallet.', '任何支持 X Layer 的浏览器钱包，例如 Rabby、MetaMask 或 OKX Wallet。']],
          [['Is there a minimum deposit?', '有最低存入金额吗？'], ['No fixed minimum, but every order must be worth at least $10.', '没有固定下限，但每笔订单价值至少 10 美元。']],
          [['Why is my OKB worth less as margin?', '为什么 OKB 计入的保证金更少？'], ['OKB counts at 75% because its price moves more. Swap it to USDT0 for full value.', 'OKB 价格波动更大，按 75% 计入。换成 USDT0 可按全额计入。']],
          [['Can I use LINTEL on my phone?', '可以在手机上使用吗？'], ['Yes. Open the site in your wallet’s browser or any mobile browser with a wallet.', '可以。在钱包内置浏览器或带钱包的手机浏览器中打开网站即可。']],
        ],
      } },
    ],
  },
];
