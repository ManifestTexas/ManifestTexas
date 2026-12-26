from film import *
f = Film('channels', 18.6, 'house', at=0, end=('Channels', 'manifesttexaslive.com/channels'))
f.say(.15, 2.9, 'Channels').say(2.9, 6.0, 'Turn the dial').say(6.0, 9.0, 'Every channel has\nits own page').say(9.0, 12.8, 'And its own numbers').say(12.8, 16.0, 'The next one\ncould be yours')
f.show(0, 'n_dial.jpg').tap(3.3, 360, 599).show(3.42, 'n_dial2.jpg', 'push', .35).tap(4.7, 30, 599).show(4.82, 'n_dial.jpg', 'fade', .25).tap(6.0, 285, 678)
f.show(6.12, 'n_page_tall.jpg', 'push', .45).foot('n_page.jpg').scroll(7.0, 420, 1.5).show(9.0, 'n_num_tall.jpg', 'push', .45).foot('n_num.jpg').cam(9.4, 1.18, 195, 395, .9).scroll(9.9, 640, 2.4).cam(12.3, 1., 195, 395, .5)
f.show(12.8, 'n_dial1.jpg', 'fade', .3).cam(13.3, 1.25, 195, 520, .9).tap(15.0, 195, 678).cam(15.3, 1., 195, 395, .5)
f.go()
