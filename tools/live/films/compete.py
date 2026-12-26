from film import *
f = Film('compete', 19.4, 'jungle', at=5.58, end=('DJ competitions', 'manifesttexaslive.com'))
f.say(.15, 2.6, 'DJ competitions').say(2.6, 6.3, 'Apply in a minute.\nIt’s free.').say(6.3, 9.9, 'Send a mix, or play live\nfrom your phone').say(9.9, 13.3, 'The crowd votes.\nThe judges score.').say(13.3, 16.8, 'One winner')
V = ('club', 0, 55, 390, 219)
f.show(0, 'c_page.jpg').show(2.5, 'c_form.jpg', 'fade', .3).scroll(2.55, 2290, 1.5).scroll(4.1, 2600, .7).tap(5.0, 195, 680).show(5.3, 'c_sent.jpg', 'push', .45)
f.show(6.4, 'c_up2.jpg', 'push', .45).cam(6.9, 1.28, 195, 440, .8).tap(8.2, 195, 648).show(8.42, 'c_up3.jpg', 'fade', .25).cam(8.4, 1.28, 195, 290, .6).cam(9.6, 1., 195, 395, .5)
f.show(9.9, 'c_vote.jpg', 'push', .45).vid(*V).cam(10.4, 1.5, 195, 380, .8).tap(11.7, 324, 429).show(11.85, 'c_voted.jpg', 'fade', .12).vid(*V).show(13.2, 'c_win.jpg', 'fade', .3).vid(*V).tap(14.7, 320, 430).show(14.86, 'c_how.jpg', 'fade', .2).vid(*V).cam(14.7, 1.4, 195, 520, .8)
f.go()
